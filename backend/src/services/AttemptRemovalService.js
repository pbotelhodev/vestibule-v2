const {hasStaffRole}=require("./staffRoles");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const activeStates=["REQUESTED","PENDING_APPROVAL"];
const statuses=["REQUESTED","PENDING_APPROVAL","APPROVED","REJECTED","RESTORED","PURGED"];
const guard=(staff,admin=false)=>{
 if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,...(admin?["ADMIN"]:["ADMIN","SALES"])))throw fail("Acesso não autorizado.",403);
};
const studentGuard=user=>{if(!user?.id||user.role!=="STUDENT"||user.status!=="ACTIVE")throw fail("Sessão inválida.",401);};
const reason=value=>{
 if(typeof value!=="string"||value.trim().length<5||value.trim().length>1000||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value))throw fail("Informe uma justificativa de 5 a 1.000 caracteres.");
 return value.trim();
};
const body=(input,keys)=>{if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).some(k=>!keys.includes(k)))throw fail("Dados inválidos.");};
const audit=(tx,actor,action,attemptId,details)=>tx.staffAudit.create({data:{actorStudentId:actor,action,targetType:"Attempt",targetId:attemptId,details}});
async function transaction(db,fn){
 for(let i=0;i<3;i++)try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(["P2034","P2002"].includes(e.code)){if(i<2)continue;throw fail("Solicitação alterada simultaneamente. Atualize a página.",409);}throw e;}
}
async function lockAttempt(tx,id,owner){
 await tx.$queryRawUnsafe('SELECT "id" FROM "Attempt" WHERE "id" = $1 FOR UPDATE',id);
 const a=await tx.attempt.findUnique({where:{id},select:{id:true,studentId:true,deletedAt:true,finishedAt:true,simulation:{select:{title:true}}}});
 if(!a||(owner&&a.studentId!==owner))throw fail("Tentativa não encontrada.",404);
 return a;
}
const snapshot=a=>({attemptId:a.id,studentId:a.studentId,simulationTitle:a.simulation.title,attemptFinishedAt:a.finishedAt});
const pending=(tx,id)=>tx.attemptRemovalRequest.findFirst({where:{attemptId:id,status:{in:activeStates}}});
const publicSelect={id:true,attemptId:true,simulationTitle:true,attemptFinishedAt:true,reason:true,status:true,reviewReason:true,createdAt:true,updatedAt:true};
async function studentRequest(db,user,id,input){
 studentGuard(user);body(input,["reason"]);const explanation=reason(input.reason);
 return transaction(db,async tx=>{
  const a=await lockAttempt(tx,id,user.id);
  if(a.deletedAt)throw fail("Tentativa já excluída.",409);
  if(await pending(tx,id))throw fail("Já existe uma solicitação em análise.",409);
  return {item:await tx.attemptRemovalRequest.create({data:{...snapshot(a),reason:explanation,source:"STUDENT"},select:publicSelect})};
 });
}
async function studentRequests(db,user,query={}){
 studentGuard(user);
 const where={studentId:user.id,...(typeof query.attemptId==="string"&&query.attemptId?{attemptId:query.attemptId}:{})};
 return {items:await db.attemptRemovalRequest.findMany({where,select:publicSelect,orderBy:{createdAt:"desc"},take:100})};
}
async function staffRequests(db,staff,query={}){
 guard(staff);const admin=hasStaffRole(staff,"ADMIN");
 const state=typeof query.status==="string"?query.status:"ALL";
 if(state!=="ALL"&&!statuses.includes(state))throw fail("Status inválido.");
 const page=Math.max(1,Math.min(100000,Number.parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):20;
 const scope=admin?{}:{OR:[{status:"REQUESTED"},{forwardedBy:staff.studentId}]};
 const where={...scope,...(state==="ALL"?{}:{status:state})};
 const [rows,total]=await Promise.all([db.attemptRemovalRequest.findMany({where,orderBy:[{createdAt:"desc"},{id:"desc"}],skip:(page-1)*pageSize,take:pageSize}),db.attemptRemovalRequest.count({where})]);
 const ids=[...new Set(rows.map(r=>r.studentId))];
 const students=ids.length?await db.student.findMany({where:{id:{in:ids}},select:{id:true,name:true,email:true}}):[];
 const map=new Map(students.map(s=>[s.id,s]));
 return {items:rows.map(r=>({...r,student:map.get(r.studentId)??null,canForward:r.status==="REQUESTED",canReview:admin&&r.status==="PENDING_APPROVAL"})),total,page,pageSize};
}
async function forwardRequest(db,staff,id,input){
 guard(staff);body(input,["reason"]);const explanation=reason(input.reason);
 return transaction(db,async tx=>{
  const req=await tx.attemptRemovalRequest.findUnique({where:{id}});
  if(!req||req.status!=="REQUESTED")throw fail("Solicitação não disponível para encaminhamento.",409);
  const a=await lockAttempt(tx,req.attemptId);
  if(a.deletedAt)throw fail("Tentativa já excluída.",409);
  const next=await tx.attemptRemovalRequest.updateMany({where:{id,status:"REQUESTED"},data:{status:"PENDING_APPROVAL",forwardedBy:staff.studentId,forwardingReason:explanation}});
  if(next.count!==1)throw fail("Solicitação já encaminhada.",409);
  await audit(tx,staff.studentId,"ATTEMPT_REMOVAL_FORWARD",a.id,{requestId:id,reason:explanation});
  return {ok:true};
 });
}
async function resolveStaffAttemptId(tx,reference){
 const id=String(reference).trim().replace(/^#\s*/,"" ).toLowerCase();
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}$/.test(id))return id;
 const matches=await tx.attempt.findMany({where:{id:{startsWith:id,mode:"insensitive"}},select:{id:true},take:2});
 if(matches.length!==1)throw fail(matches.length?"ID abreviado ambíguo. Use o ID completo da tentativa.":"Tentativa não encontrada.",matches.length?409:404);
 return matches[0].id;
}
async function staffRequest(db,staff,id,input){
 guard(staff);body(input,["reason"]);const explanation=reason(input.reason);
 return transaction(db,async tx=>{
  id=await resolveStaffAttemptId(tx,id);
  const a=await lockAttempt(tx,id);
  if(a.deletedAt)throw fail("Tentativa já excluída.",409);
  if(await pending(tx,id))throw fail("Já existe uma solicitação em análise.",409);
  const item=await tx.attemptRemovalRequest.create({data:{...snapshot(a),reason:explanation,source:"STAFF",status:"PENDING_APPROVAL",forwardedBy:staff.studentId,forwardingReason:explanation}});
  await audit(tx,staff.studentId,"ATTEMPT_REMOVAL_REQUEST",id,{requestId:item.id,reason:explanation});
  return {item};
 });
}
async function archive(tx,staff,a,request,explanation){
 if(a.deletedAt)throw fail("Tentativa já excluída.",409);
 await tx.attempt.update({where:{id:a.id},data:{deletedAt:new Date()}});
 if(request)await tx.attemptRemovalRequest.update({where:{id:request.id},data:{status:"APPROVED",reviewedAt:new Date(),reviewedBy:staff.studentId,reviewReason:explanation}});
 else request=await tx.attemptRemovalRequest.create({data:{...snapshot(a),reason:explanation,source:"ADMIN",status:"APPROVED",reviewedAt:new Date(),reviewedBy:staff.studentId,reviewReason:explanation}});
 await audit(tx,staff.studentId,"ATTEMPT_ARCHIVE",a.id,{requestId:request.id,studentId:a.studentId,reason:explanation});
 return {ok:true};
}
async function decide(db,staff,id,input){
 guard(staff,true);body(input,["decision","reason"]);const explanation=reason(input.reason);
 if(!["APPROVED","REJECTED"].includes(input.decision))throw fail("Decisão inválida.");
 return transaction(db,async tx=>{
  const req=await tx.attemptRemovalRequest.findUnique({where:{id}});
  if(!req||req.status!=="PENDING_APPROVAL")throw fail("Solicitação não está aguardando aprovação.",409);
  const a=await lockAttempt(tx,req.attemptId);
  if(a.deletedAt)throw fail("Tentativa já excluída.",409);
  if(input.decision==="APPROVED")return archive(tx,staff,a,req,explanation);
  await tx.attemptRemovalRequest.update({where:{id},data:{status:"REJECTED",reviewedBy:staff.studentId,reviewedAt:new Date(),reviewReason:explanation}});
  await audit(tx,staff.studentId,"ATTEMPT_REMOVAL_REJECT",a.id,{requestId:id,reason:explanation});
  return {ok:true};
 });
}
async function directArchive(db,staff,id,input){
 guard(staff,true);body(input,["reason"]);const explanation=reason(input.reason);
 return transaction(db,async tx=>{
  const a=await lockAttempt(tx,id);
  return archive(tx,staff,a,await pending(tx,id),explanation);
 });
}
async function restore(db,staff,id){
 guard(staff,true);
 return transaction(db,async tx=>{
  const a=await lockAttempt(tx,id);
  if(!a.deletedAt)throw fail("Tentativa não está na lixeira.",409);
  await tx.attempt.update({where:{id},data:{deletedAt:null}});
  await tx.attemptRemovalRequest.updateMany({where:{attemptId:id,status:"APPROVED"},data:{status:"RESTORED"}});
  await audit(tx,staff.studentId,"ATTEMPT_RESTORE",id,{studentId:a.studentId});
  return {ok:true};
 });
}
async function purge(db,staff,id,input){
 guard(staff,true);body(input,["reason"]);const explanation=reason(input.reason);
 return transaction(db,async tx=>{
  const a=await lockAttempt(tx,id);
  if(!a.deletedAt)throw fail("Envie a tentativa à lixeira primeiro.",409);
  await tx.attemptAnswer.deleteMany({where:{attemptId:id}});
  await tx.attempt.delete({where:{id}});
  await tx.attemptRemovalRequest.updateMany({where:{attemptId:id,status:"APPROVED"},data:{status:"PURGED"}});
  await audit(tx,staff.studentId,"ATTEMPT_PURGE",id,{studentId:a.studentId,reason:explanation});
  return {ok:true};
 });
}
module.exports={studentRequest,studentRequests,staffRequests,forwardRequest,staffRequest,decide,directArchive,restore,purge};
