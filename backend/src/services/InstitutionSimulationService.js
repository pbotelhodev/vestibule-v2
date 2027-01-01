const {normalizeSchedule,scheduleKeys,validateSchedule,audienceIds}=require("./InstitutionExamSchedule");
const {randomUUID}=require("node:crypto");
const {normalizeSimulation,normalizeSimulationReferences,validateComplete}=require("./StaffSimulationService");
const {INSTITUTION_MAX_QUESTIONS}=require("./simulationLimits");
const {validateSimulationMedia}=require("./LocalMediaService");
const {simulationSource,activeInstitutionAccess,effectiveInstitutionModules,trialInfo}=require("./institutionContract");
const {contextFor}=require("./InstitutionPortalAuthService");

const REVIEW_STATES=["DRAFT","PENDING","APPROVED","REJECTED"];
const ROLES=["ADMIN","MANAGER","TEACHER"];
const leader=actor=>["ADMIN","MANAGER"].includes(actor?.member?.role);
const fail=(message,status=400)=>Object.assign(new Error(message),{status,statusCode:status});
const has=(v,key)=>Object.hasOwn(v,key);
const audienceInclude={include:{institutionClass:{select:{id:true,name:true,archivedAt:true}}},orderBy:{classId:"asc"}};const detailInclude={audienceClasses:audienceInclude,_count:{select:{questions:true,attempts:true,institutions:true,scheduledRuns:true}},questions:{orderBy:{order:"asc"},include:{alternatives:{orderBy:{letter:"asc"}}}}};
const reviewFields={reviewStatus:true,submittedAt:true,submittedBy:true,reviewedAt:true,reviewedBy:true,rejectionReason:true};
const listSelect={id:true,publicId:true,title:true,description:true,subject:true,timePerQuestionsSecond:true,totalTimeSeconds:true,requiredPlan:true,published:true,deletedAt:true,createdAt:true,updatedAt:true,ownerInstitutionId:true,createdByInstitutionMemberId:true,opensAt:true,closesAt:true,audienceClassId:true,audienceClass:{select:{id:true,name:true}},audienceClasses:audienceInclude,...reviewFields,_count:{select:{questions:true,attempts:true,institutions:true,scheduledRuns:true}}};
const draftReview=()=>({reviewStatus:"DRAFT",published:false,submittedAt:null,submittedBy:null,reviewedAt:null,reviewedBy:null,rejectionReason:null});
const splitAudience=data=>{const {audienceClassIds,...fields}=data;const ids=audienceClassIds??(has(data,"audienceClassId")?(data.audienceClassId?[data.audienceClassId]:[]):undefined);return {fields,ids};};
async function replaceAudience(tx,simulationId,institutionId,ids){if(ids===undefined)return;await tx.simulationAudienceClass.deleteMany({where:{simulationId,institutionId}});if(ids.length)await tx.simulationAudienceClass.createMany({data:ids.map(classId=>({simulationId,classId,institutionId}))});}
const nested=questions=>questions.map(({alternatives,...q})=>({...q,alternatives:{create:alternatives}}));
function guard(actor,adminOnly=false){
 if(!actor?.institution?.id||actor.institution.status!=="ACTIVE"||actor?.member?.active!==true||actor.member.institutionId!==actor.institution.id||!ROLES.includes(actor.member.role)||!actor.member.id||adminOnly&&!leader(actor))throw fail("Você não tem permissão para esta operação.",403);
 if(trialInfo(actor.contract).status==="EXPIRED"&&(!activeInstitutionAccess(actor.contract)||!["OWN","BOTH"].includes(simulationSource(effectiveInstitutionModules(actor.contract)))))throw fail("O período de teste terminou. Contrate o recurso para acessar os simulados próprios.",403);
 return actor;
}
function requireWrite(actor,adminOnly=false){
 guard(actor,adminOnly);
 if(!activeInstitutionAccess(actor.contract)||!["OWN","BOTH"].includes(simulationSource(effectiveInstitutionModules(actor.contract))))throw fail(leader(actor)?"O contrato vigente não inclui a criação de simulados próprios.":"A criação de simulados está indisponível no momento.",403);
 if(actor.member.role==="TEACHER"&&!actor.member.subjects?.length)throw fail("Nenhuma matéria vinculada ao professor.",403);
}
const teacherScope=actor=>{
 if(leader(actor))return {};
 const subjects=Array.isArray(actor.member.subjects)?actor.member.subjects:[];
 return {
  createdByInstitutionMemberId:actor.member.id,
  subject:{in:subjects},
  questions:{every:{subject:{in:subjects}}}
 };
};
function validateTeacherSubjects(actor,subject,questions){
 if(leader(actor))return;
 const subjects=new Set(actor.member.subjects??[]);
 if(!subjects.has(subject)||questions.some(q=>!subjects.has(q.subject)))throw fail("O professor só pode usar as matérias vinculadas ao seu perfil.",403);
}
function integer(value,fallback,max,label){
 if(value===undefined||value==="")return fallback;
 if(!(/^\d+$/).test(String(value))||Array.isArray(value)||!Number.isSafeInteger(+value)||+value<1||+value>max)throw fail(label+" inválido.");
 return +value;
}
function paginated(query={}){
 if(!query||typeof query!=="object"||Array.isArray(query))throw fail("Filtros inválidos.");
 const page=integer(query.page,1,1000000,"Página"),pageSize=integer(query.pageSize,20,100,"Tamanho de página");
 return {page,pageSize,skip:(page-1)*pageSize,take:pageSize};
}
function textQuery(query){
 const value=query.query??query.search??"";
 if(typeof value!=="string"||value.length>200)throw fail("Pesquisa inválida.");
 return value.trim();
}
function normalizeBody(input,partial=false){
 if(!input||typeof input!=="object"||Array.isArray(input))throw fail("Simulado inválido.");
 if(has(input,"requiredPlan")&&(typeof input.requiredPlan!=="string"||input.requiredPlan.trim().toUpperCase()!=="FREE"))throw fail("Simulados da instituição não possuem planos pessoais.");
 if(input.enemYear!=null||Array.isArray(input.questions)&&input.questions.some(q=>q?.enemItemRef))throw fail("A TRI oficial é vinculada pelo acervo Vestibule.");
 const schedule=normalizeSchedule(input);
 const core=Object.fromEntries(Object.entries(input).filter(([key])=>!scheduleKeys.includes(key)));
 const data=partial&&!Object.keys(core).length?{}:normalizeSimulation(partial?core:{...core,requiredPlan:"FREE"},partial,INSTITUTION_MAX_QUESTIONS);
 if(!Object.keys(data).length&&!Object.keys(schedule).length)throw fail("Informe ao menos um campo.");
 return {...data,...schedule};
}
function validateReviewStatus(simulation){
 if(!REVIEW_STATES.includes(simulation.reviewStatus)||simulation.published&&simulation.reviewStatus!=="APPROVED")throw fail("Estado de revisão inválido.",409);
 return simulation.reviewStatus;
}
function assertOwnedTeacher(actor,simulation){
 if(!leader(actor)&&(simulation.createdByInstitutionMemberId!==actor.member.id||!(actor.member.subjects??[]).includes(simulation.subject)||simulation.questions?.some(q=>!(actor.member.subjects??[]).includes(q.subject))))throw fail("Simulado não encontrado.",404);
}
async function getDirect(db,actor,id,allowTrash=false){
 if(typeof id!=="string"||!id||id.length>120)throw fail("Simulado inválido.");
 const row=await db.simulation.findFirst({where:{id,ownerInstitutionId:actor.institution.id,...(!allowTrash?{deletedAt:null}:{})},include:detailInclude});
 if(!row||row.ownerInstitutionId!==actor.institution.id||!allowTrash&&row.deletedAt)throw fail("Simulado não encontrado.",404);
 assertOwnedTeacher(actor,row);
 return row;
}
async function liveWrite(db,actor,adminOnly,work){
 guard(actor,adminOnly);
 try{
  return await db.$transaction(async tx=>{
   const live=await contextFor(tx,actor.member.id,actor.institution.id);
   if(!live)throw fail("Sua sessão institucional não possui mais acesso.",403);
   requireWrite(live,adminOnly);
   return work(tx,live);
  },{isolationLevel:"Serializable",timeout:20000,maxWait:5000});
 }catch(err){
  if(["P2034","P2003","P2025"].includes(err.code))throw fail("O registro foi alterado simultaneamente. Atualize a página e tente novamente.",409);
  throw err;
 }
}
function locked(db,actor,id,adminOnly,work,allowTrash=false){
 return liveWrite(db,actor,adminOnly,async(tx,live)=>{
  // Scoped lock ensures foreign simulation IDs cannot lock another tenant's data.
  await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id" = ${id} AND "ownerInstitutionId" = ${live.institution.id} FOR UPDATE`;
  const row=await getDirect(tx,live,id,allowTrash);
  return work(tx,live,row,validateReviewStatus(row));
 });
}
const audit=(tx,actor,action,targetId,details={})=>tx.staffAudit.create({data:{actorStudentId:actor.institution.id,action,targetType:"InstitutionSimulation",targetId,details:{institutionId:actor.institution.id,memberId:actor.member.id,...details}}});

async function listSimulations(db,actor,query={}){
 guard(actor);
 const p=paginated(query),search=textQuery(query);
 const status=query.reviewStatus===""||query.reviewStatus===undefined?null:query.reviewStatus;
 if(status!==null&&status!=="TRASH"&&!REVIEW_STATES.includes(status))throw fail("Situação de revisão inválida.");
 if(status==="TRASH"&&!leader(actor))throw fail("Somente a gestão pode consultar a lixeira.",403);
 const base={ownerInstitutionId:actor.institution.id,...teacherScope(actor),deletedAt:status==="TRASH"?{not:null}:null,
  ...(search?{OR:["title","description","publicId"].map(key=>({[key]:{contains:search,mode:"insensitive"}}))}:{})};
 const where={...base,...(status&&status!=="TRASH"?{reviewStatus:status}:{})};
 const [items,total,groups]=await db.$transaction([
  db.simulation.findMany({where,select:listSelect,orderBy:[{updatedAt:"desc"},{id:"asc"}],skip:p.skip,take:p.take}),
  db.simulation.count({where}),
  db.simulation.groupBy({by:["reviewStatus"],where:base,_count:{_all:true}})
 ]);
 const stats=Object.fromEntries(REVIEW_STATES.map(state=>[state,0]));
 for(const group of groups)if(REVIEW_STATES.includes(group.reviewStatus))stats[group.reviewStatus]=group._count._all;
 return {items,total,page:p.page,pageSize:p.pageSize,stats};
}

const BANK_SUBJECTS=new Set(["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"]);
function bankWhere(actor,{subject,search,topic,excludeSimulationId}={}){
 requireWrite(actor);
 if(!effectiveInstitutionModules(actor.contract).includes("questoes"))throw fail("O banco de questões não está habilitado.",403);
 const assigned=leader(actor)?null:actor.member.subjects??[];
 if(subject&&(!BANK_SUBJECTS.has(subject)||assigned&&!assigned.includes(subject)))throw fail("Matéria não autorizada.",403);
 const source={ownerInstitutionId:actor.institution.id,deletedAt:null,...(excludeSimulationId?{id:{not:excludeSimulationId}}:{}),OR:[{published:true,reviewStatus:"APPROVED"},{createdByInstitutionMemberId:actor.member.id,reviewStatus:{in:["DRAFT","REJECTED","APPROVED"]}}]};
 return {simulation:source,...(subject?{subject}:assigned?{subject:{in:assigned}}:{}),...(topic?{topic:{contains:topic,mode:"insensitive"}}:{}),...(search?{OR:[{statement:{contains:search,mode:"insensitive"}},{topic:{contains:search,mode:"insensitive"}},{simulation:{title:{contains:search,mode:"insensitive"}}}]}:{})};
}
async function listQuestionBank(db,actor,query={}){
 const p=paginated(query),search=textQuery(query),subject=query.subject||undefined,topic=query.topic??"",excludeSimulationId=query.excludeSimulationId||undefined;
 if(typeof topic!=="string"||topic.length>200||excludeSimulationId&&(typeof excludeSimulationId!=="string"||excludeSimulationId.length>120))throw fail("Filtros inválidos.");
 const where=bankWhere(actor,{subject,search,topic:topic.trim(),excludeSimulationId});
 const select={id:true,order:true,subject:true,topic:true,statement:true,statementAfterImage:true,imageUrl:true,imageAlt:true,imageCaption:true,alternatives:{orderBy:{letter:"asc"},select:{letter:true,text:true,isCorrect:true,imageUrl:true,imageCaption:true}},simulation:{select:{id:true,title:true,references:true}}};
 const [rows,total]=await db.$transaction([db.question.findMany({where,select,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:p.skip,take:p.take}),db.question.count({where})]);
 const items=rows.map(({simulation,...question})=>({...question,sourceSimulationId:simulation.id,sourceTitle:simulation.title,references:(Array.isArray(simulation.references)?simulation.references:[]).filter(n=>n.from<=question.order&&(n.to==null||n.to>=question.order)).map(({title,text,imageUrl,imageAlt,from,to})=>({title,text,imageUrl,imageAlt,from,to}))}));
 return {items,total,page:p.page,pageSize:p.pageSize};
}
async function getSimulation(db,actor,id){
 guard(actor);return {simulation:await getDirect(db,actor,id)};
}
async function createSimulation(db,actor,input){
 guard(actor);
 const {questions,...data}=normalizeBody(input);
 if(data.published===true&&!leader(actor))throw fail("Professores precisam enviar o simulado para aprovação.",403);
 return liveWrite(db,actor,false,async(tx,live)=>{
  if(data.published===true&&!leader(live))throw fail("Professores precisam enviar o simulado para aprovação.",403);
  validateTeacherSubjects(live,data.subject,questions);
  await validateSchedule(tx,live.institution.id,data,{publish:data.published===true});
  if(data.published===true)validateComplete(questions,"publicar",INSTITUTION_MAX_QUESTIONS);
  await validateSimulationMedia({questions,references:data.references},live.institution.id);
  const review=data.published===true?{...draftReview(),published:true,reviewStatus:"APPROVED",reviewedAt:new Date(),reviewedBy:live.member.id}:draftReview();
  const {fields,ids}=splitAudience(data);let simulation=await tx.simulation.create({data:{...fields,...review,ownerInstitutionId:live.institution.id,createdByInstitutionMemberId:live.member.id,publicId:randomUUID(),requiredPlan:"FREE",questions:{create:nested(questions)}},include:detailInclude});
  await replaceAudience(tx,simulation.id,live.institution.id,ids);if(ids!==undefined)simulation=await getDirect(tx,live,simulation.id);
  await audit(tx,live,"INSTITUTION_SIMULATION_CREATE",simulation.id,{published:simulation.published,questionCount:questions.length});
  return {simulation};
 });
}
async function updateSimulation(db,actor,id,input){
 guard(actor);const {questions,...data}=normalizeBody(input,true);
 if(data.published===true&&!leader(actor))throw fail("Somente a gestão pode publicar.",403);
 return locked(db,actor,id,false,async(tx,live,previous,status)=>{
  if(data.published===true&&!leader(live))throw fail("Somente a gestão pode publicar.",403);
  if(data.published===false&&previous._count.scheduledRuns>0&&previous.closesAt&&+new Date(previous.closesAt)>Date.now())throw fail("Há prova agendada em andamento. Aguarde o encerramento.",409);
  if(status==="PENDING")throw fail("Este simulado está em análise. Aprove ou devolva antes de alterar.",409);
  if(!leader(live)&&(!["DRAFT","REJECTED"].includes(status)||previous.published))throw fail("Professores só podem editar seus rascunhos ou provas devolvidas.",403);
  const substantive=["subject","requiredPlan","timePerQuestionsSecond","totalTimeSeconds","questions","references",...scheduleKeys].some(key=>has(input,key));
  if(substantive&&(previous._count.attempts>0||previous._count.scheduledRuns>0))throw fail("Este simulado possui tentativas. Apenas título, descrição ou publicação podem ser alterados.",409);
  if(previous.published&&substantive&&data.published===undefined)throw fail("Confirme a publicação ou retire o simulado do ar antes de editar questões.",409);
  const {fields,ids}=splitAudience(data);await validateSchedule(tx,live.institution.id,{...previous,...data,...(ids!==undefined?{audienceClassIds:ids}:{})},{publish:data.published===true&&!previous.published||scheduleKeys.some(k=>has(data,k))&&data.published===true});
  const nextQuestions=questions??previous.questions;
  validateTeacherSubjects(live,data.subject??previous.subject,nextQuestions);
  if(questions!==undefined||has(data,"references")||data.published===true){
   const notes=normalizeSimulationReferences(data.references??previous.references??[],nextQuestions.length,INSTITUTION_MAX_QUESTIONS);
   if(has(data,"references"))data.references=notes;
   await validateSimulationMedia({questions:nextQuestions,references:notes},live.institution.id);
  }
  if(data.published===true)validateComplete(nextQuestions,"publicar",INSTITUTION_MAX_QUESTIONS);
  const review=data.published===true?{reviewStatus:"APPROVED",published:true,reviewedAt:new Date(),reviewedBy:live.member.id,rejectionReason:null,...(status!=="APPROVED"?{submittedAt:null,submittedBy:null}:{})}:
   (data.published===false&&(previous.published||status==="APPROVED")||status==="REJECTED")?draftReview():{};
  if(questions!==undefined){
   await tx.alternative.deleteMany({where:{question:{simulationId:id}}});
   await tx.question.deleteMany({where:{simulationId:id}});
  }
  let simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{...fields,...review,...(questions!==undefined?{questions:{create:nested(questions)}}:{})},include:detailInclude});
  await replaceAudience(tx,id,live.institution.id,ids);if(ids!==undefined)simulation=await getDirect(tx,live,id);
  await audit(tx,live,"INSTITUTION_SIMULATION_UPDATE",id,{fields:Object.keys(input),published:simulation.published,previousReviewStatus:status,reviewStatus:simulation.reviewStatus});
  return {simulation};
 });
}
async function submitSimulation(db,actor,id){
 return locked(db,actor,id,false,async(tx,live,previous,status)=>{
  if(!["DRAFT","REJECTED"].includes(status)||previous.published)throw fail("Apenas rascunhos ou provas devolvidas podem ser enviados para aprovação.",409);
  validateTeacherSubjects(live,previous.subject,previous.questions);
  await validateSchedule(tx,live.institution.id,previous,{publish:true});
  validateComplete(previous.questions,"enviar para aprovação",INSTITUTION_MAX_QUESTIONS);
  normalizeSimulationReferences(previous.references??[],previous.questions.length,INSTITUTION_MAX_QUESTIONS);
  await validateSimulationMedia(previous,live.institution.id);
  const simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{reviewStatus:"PENDING",published:false,submittedAt:new Date(),submittedBy:live.member.id,reviewedAt:null,reviewedBy:null,rejectionReason:null},include:detailInclude});
  await audit(tx,live,"INSTITUTION_SIMULATION_SUBMIT",id,{previousReviewStatus:status});return {simulation};
 });
}
async function approveSimulation(db,actor,id){
 return locked(db,actor,id,true,async(tx,live,previous,status)=>{
  if(status!=="PENDING"||previous.published)throw fail("Apenas simulados em análise podem ser aprovados.",409);
  await validateSchedule(tx,live.institution.id,previous,{publish:true});
  validateComplete(previous.questions,"aprovar",INSTITUTION_MAX_QUESTIONS);
  normalizeSimulationReferences(previous.references??[],previous.questions.length,INSTITUTION_MAX_QUESTIONS);
  await validateSimulationMedia(previous,live.institution.id);
  const simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{reviewStatus:"APPROVED",published:true,reviewedAt:new Date(),reviewedBy:live.member.id,rejectionReason:null},include:detailInclude});
  await audit(tx,live,"INSTITUTION_SIMULATION_APPROVE",id,{previousReviewStatus:status});return {simulation};
 });
}
async function rejectSimulation(db,actor,id,input){
 guard(actor,true);
 const reason=typeof input?.reason==="string"?input.reason.trim():"";
 if(!reason||reason.length>500||Object.keys(input).some(key=>key!=="reason")||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(reason))throw fail("Informe o motivo da devolução em até 500 caracteres.");
 return locked(db,actor,id,true,async(tx,live,previous,status)=>{
  if(status!=="PENDING"||previous.published)throw fail("Apenas simulados em análise podem ser devolvidos.",409);
  const simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{reviewStatus:"REJECTED",published:false,reviewedAt:new Date(),reviewedBy:live.member.id,rejectionReason:reason},include:detailInclude});
  await audit(tx,live,"INSTITUTION_SIMULATION_REJECT",id,{reason});return {simulation};
 });
}
async function archiveSimulation(db,actor,id){
 return locked(db,actor,id,true,async(tx,live,previous)=>{
  if(previous._count.scheduledRuns>0&&previous.closesAt&&+new Date(previous.closesAt)>Date.now())throw fail("Há prova agendada em andamento. Aguarde o encerramento.",409);
  if(previous.deletedAt)throw fail("Simulado já está arquivado.",409);
  const simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{deletedAt:new Date(),published:false},include:detailInclude});
  await audit(tx,live,"INSTITUTION_SIMULATION_ARCHIVE",id,{title:previous.title});return {simulation};
 },true);
}
async function restoreSimulation(db,actor,id){
 return locked(db,actor,id,true,async(tx,live,previous)=>{
  if(!previous.deletedAt)throw fail("Simulado não está arquivado.",409);
  const simulation=await tx.simulation.update({where:{id,ownerInstitutionId:live.institution.id},data:{deletedAt:null,...draftReview()},include:detailInclude});
  await audit(tx,live,"INSTITUTION_SIMULATION_RESTORE",id);return {simulation};
 },true);
}
async function listResults(db,actor,id,query={}){
 guard(actor);
 const p=paginated(query),simulation=await getDirect(db,actor,id,true);
 const where={simulationId:simulation.id,institutionId:actor.institution.id,deletedAt:null};
 const [rows,total,totalQuestions,correctAnswers]=await db.$transaction([
  db.attempt.findMany({where,orderBy:[{finishedAt:"desc"},{id:"asc"}],skip:p.skip,take:p.take,select:{id:true,studentId:true,finishedAt:true,answers:{select:{alternative:{select:{isCorrect:true}}}}}}),
  db.attempt.count({where}),
  db.attemptAnswer.count({where:{attempt:where}}),
  db.attemptAnswer.count({where:{attempt:where,alternative:{isCorrect:true}}})
 ]);
 const ids=[...new Set(rows.map(row=>row.studentId))];
 // Names for these specific historically recorded institutional submissions,
 // no email, profile details, personal exam history or response content.
 const names=ids.length?await db.student.findMany({where:{id:{in:ids},role:"STUDENT"},select:{id:true,name:true}}):[];
 const byId=new Map(names.map(row=>[row.id,row.name]));
 const items=rows.map(row=>{
  const totalQuestions=row.answers.length,correctAnswers=row.answers.filter(answer=>answer.alternative?.isCorrect===true).length;
  return {attemptId:row.id,studentId:row.studentId,studentName:byId.get(row.studentId)??"Aluno",finishedAt:row.finishedAt,totalQuestions,correctAnswers,percentage:totalQuestions?Number((correctAnswers/totalQuestions*100).toFixed(2)):0};
 });
 return {items,total,page:p.page,pageSize:p.pageSize,summary:{attempts:total,totalQuestions,correctAnswers,averagePercentage:totalQuestions?Number((correctAnswers/totalQuestions*100).toFixed(2)):0}};
}
module.exports={listQuestionBank,bankWhere,listSimulations,getSimulation,createSimulation,updateSimulation,submitSimulation,approveSimulation,rejectSimulation,archiveSimulation,restoreSimulation,listResults,teacherScope,validateTeacherSubjects,requireWrite};
