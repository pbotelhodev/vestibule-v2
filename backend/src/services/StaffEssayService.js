const {hasStaffRole}=require("./staffRoles");
const {criteria}=require("./EssayFeedbackRubric");
const {dayKey,dailyKey,currentDaily,MAX_DAILY_ATTEMPTS}=require("./EssayService");
const fail=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const states=["PENDING","REVIEWING","REVIEWED"];
const reasons=["SUPPORT_REQUEST","DUPLICATE","POLICY","OTHER"];
function authorized(actor){if(actor?.active!==true||actor.removedAt||!actor.studentId||!hasStaffRole(actor,"ADMIN"))throw fail("Você não tem permissão para esta operação.",403);}
const summary={id:true,themeId:true,themeTitle:true,institutionId:true,status:true,score:true,reviewSource:true,submittedAt:true,reviewedAt:true,archivedAt:true,archiveReason:true,updatedAt:true};
const detail={...summary,body:true,feedback:true,studentId:true,clientKey:true};
function safeRow(row){const {institutionId,studentId,clientKey,...rest}=row;return {...rest,scope:institutionId?"SCHOOL":"PERSONAL"};}
const audit=(tx,actor,action,id,details)=>tx.staffAudit.create({data:{actorStudentId:actor.studentId,action,targetType:"EssaySubmission",targetId:id,details}});
function filters(q={}){
 const page=Number(q.page||1),pageSize=Number(q.pageSize||30);
 if(!Number.isInteger(page)||page<1||page>100000||![30,50,100].includes(pageSize))throw fail("Paginação inválida.");
 const where={status:{in:states},archivedAt:null};
 if(q.archived==="true")where.archivedAt={not:null};else if(q.archived&&q.archived!=="false")throw fail("Filtro inválido.");
 if(q.status){if(!states.includes(q.status))throw fail("Situação inválida.");where.status=q.status;}
 if(q.scope){if(!["PERSONAL","SCHOOL"].includes(q.scope))throw fail("Ambiente inválido.");where.institutionId=q.scope==="PERSONAL"?null:{not:null};}
 if(q.source){if(!["AI","TEACHER","NONE"].includes(q.source))throw fail("Origem inválida.");where.reviewSource=q.source==="NONE"?null:q.source;}
 if(q.search){if(typeof q.search!=="string"||q.search.length>120)throw fail("Busca inválida.");const text=q.search.trim();if(text)where.OR=[{themeTitle:{contains:text,mode:"insensitive"}},{id:text}];}
 return {where,page,pageSize,skip:(page-1)*pageSize};
}
async function list(db,actor,q){
 authorized(actor);const {where,page,pageSize,skip}=filters(q);
 const [rows,total]=await db.$transaction([db.essaySubmission.findMany({where,select:summary,skip,take:pageSize,orderBy:[{submittedAt:"desc"},{id:"asc"}]}),db.essaySubmission.count({where})]);
 return {items:rows.map(safeRow),total,page,pageSize,criteria,reasons};
}
async function retryEligibility(tx,item,date=dayKey()){
 if(!item?.submittedAt||dayKey(new Date(item.submittedAt))!==date)return {allowed:false,reason:"Somente envio de hoje pode receber nova tentativa."};
 if(!["PENDING","REVIEWED"].includes(item.status))return {allowed:false,reason:"Aguarde a correção em andamento."};
 const scope={studentId:item.studentId,institutionId:item.institutionId},current=await currentDaily(tx,scope,date);
 if(current.item&&current.item.id!==item.id)return {allowed:false,reason:"Já existe uma tentativa mais recente para hoje."};
 if(current.attempt>=MAX_DAILY_ATTEMPTS)return {allowed:false,reason:"Limite de tentativas extras do dia atingido."};
 return {allowed:true,scope,date,attempt:current.item?current.attempt+1:2};
}
async function read(db,actor,id){
 authorized(actor);
 return db.$transaction(async tx=>{
  const item=await tx.essaySubmission.findFirst({where:{id,status:{in:states}},select:detail});
  if(!item)throw fail("Redação não encontrada.",404);
  await audit(tx,actor,"ESSAY_VIEW",id,{archived:!!item.archivedAt});
  const retry=await retryEligibility(tx,item);
  const student=await tx.student.findUnique({where:{id:item.studentId},select:{name:true,status:true,deletedAt:true,role:true}});
  const active=student?.status==="ACTIVE"&&!student.deletedAt&&student.role==="STUDENT";
  return {item:{...safeRow(item),studentName:student?.name||"Aluno",canRetry:retry.allowed&&active,retryReason:!active?"A conta do aluno está indisponível.":retry.reason||null},criteria,reasons};
 });
}
async function permitRetry(db,actor,id,input){
 authorized(actor);
 if(input?.confirm!==true||!reasons.includes(input?.reason))throw fail("Confirme a autorização e informe o motivo.");
 return db.$transaction(tx=>permitRetryTx(tx,actor,id,input),{isolationLevel:"Serializable"});
}
async function permitRetryTx(tx,actor,id,input,ticketId=null){
 authorized(actor);
 if(input?.confirm!==true||!reasons.includes(input?.reason))throw fail("Confirme a autorização e informe o motivo.");
  const item=await tx.essaySubmission.findFirst({where:{id,status:{in:states}},select:detail});
  if(!item)throw fail("Redação não encontrada.",404);
  const student=await tx.student.findUnique({where:{id:item.studentId},select:{status:true,deletedAt:true,role:true}});
  if(!student||student.status!=="ACTIVE"||student.deletedAt||student.role!=="STUDENT")throw fail("A conta do aluno está indisponível.",409);
  const eligibility=await retryEligibility(tx,item);
  if(!eligibility.allowed)throw fail(eligibility.reason,409);
  const {scope,date,attempt}=eligibility;
  const newRow=await tx.essaySubmission.create({data:{...scope,clientKey:dailyKey(scope,date,attempt),themeId:item.themeId,themeTitle:item.themeTitle,status:"DRAFT",body:""}});
  await audit(tx,actor,"ESSAY_RETRY_ALLOWED",id,{newEssayId:newRow.id,date,attempt,reason:input.reason,...(ticketId?{ticketId}:{})});
  return {allowed:true,newEssayId:newRow.id,attempt};
}
async function archive(db,actor,id,input){
 authorized(actor);
 if(input?.confirm!==true||!reasons.includes(input?.reason))throw fail("Confirme a remoção e informe o motivo.");
 return db.$transaction(async tx=>{
  const old=await tx.essaySubmission.findFirst({where:{id,status:{in:states},archivedAt:null},select:summary});
  if(!old)throw fail("Redação não encontrada.",404);
  if(old.status==="REVIEWING")throw fail("Aguarde a correção automática terminar.",409);
  const changed=await tx.essaySubmission.updateMany({where:{id,archivedAt:null,status:{in:["PENDING","REVIEWED"]}},data:{archivedAt:new Date(),archivedBy:actor.studentId,archiveReason:input.reason}});
  if(!changed.count)throw fail("A redação mudou. Atualize antes de remover.",409);
  await audit(tx,actor,"ESSAY_ARCHIVE",id,{reason:input.reason,previousStatus:old.status});
  return {archived:true};
 },{isolationLevel:"Serializable"});
}
async function restore(db,actor,id,input){
 authorized(actor);if(input?.confirm!==true)throw fail("Confirme a restauração.");
 return db.$transaction(async tx=>{
  const changed=await tx.essaySubmission.updateMany({where:{id,archivedAt:{not:null},status:{in:states}},data:{archivedAt:null,archivedBy:null,archiveReason:null}});
  if(!changed.count)throw fail("Redação não encontrada na lixeira.",404);
  await audit(tx,actor,"ESSAY_RESTORE",id,{});return {restored:true};
 },{isolationLevel:"Serializable"});
}
module.exports={list,read,permitRetry,permitRetryTx,retryEligibility,archive,restore,filters,reasons};
