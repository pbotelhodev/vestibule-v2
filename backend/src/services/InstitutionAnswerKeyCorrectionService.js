const {contextFor}=require("./InstitutionPortalAuthService");
const {requireWrite,teacherScope}=require("./InstitutionSimulationService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const manager=a=>["ADMIN","MANAGER"].includes(a.member.role);
const validId=v=>typeof v==="string"&&v.length>0&&v.length<=120;
const reasonOf=v=>{if(typeof v!=="string"||!v.trim()||v.trim().length>500)throw fail("Informe uma justificativa de até 500 caracteres.");return v.trim();};
function guard(a){if(!a?.member||!a?.institution?.id||a.member.institutionId!==a.institution.id||!a.member.active||a.institution.status!=="ACTIVE"||!["TEACHER","MANAGER","ADMIN"].includes(a.member.role))throw fail("Acesso negado.",403);}
async function transact(db,a,fn){
 guard(a);
 try{return await db.$transaction(async tx=>{
  const live=await contextFor(tx,a.member.id,a.institution.id);
  if(!live)throw fail("Sessão inválida.",403);
  requireWrite(live);
  return fn(tx,live);
 },{isolationLevel:"Serializable",timeout:60000,maxWait:5000});}
 catch(e){if(["P2002","P2034","P2025"].includes(e.code))throw fail("Outra alteração ocorreu simultaneamente. Atualize e tente novamente.",409);throw e;}
}
async function scopedSimulation(tx,a,id){
 if(!validId(id))throw fail("Simulado inválido.");
 await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id"=${id} AND "ownerInstitutionId"=${a.institution.id} FOR UPDATE`;
 const sim=await tx.simulation.findFirst({where:{id,ownerInstitutionId:a.institution.id,...teacherScope(a),deletedAt:null,published:true,reviewStatus:"APPROVED"},include:{questions:{include:{alternatives:true}}}});
 if(!sim)throw fail("Simulado publicado não encontrado.",404);
 return sim;
}
function parseChanges(sim,changes){
 if(!Array.isArray(changes)||!changes.length||changes.length>sim.questions.length)throw fail("Selecione as questões a corrigir.");
 const seen=new Set();
 return changes.map(value=>{
  const {questionId,alternativeId}=value??{};
  const q=sim.questions.find(q=>q.id===questionId);
  const next=q?.alternatives.find(x=>x.id===alternativeId);
  const old=q?.alternatives.filter(x=>x.isCorrect);
  if(!q||!next||old.length!==1||old[0].id===next.id||seen.has(q.id))throw fail("Questão ou alternativa inválida, repetida ou sem mudança.");
  seen.add(q.id);
  return {questionId:q.id,order:q.order,oldAlternativeId:old[0].id,oldLetter:old[0].letter,newAlternativeId:next.id,newLetter:next.letter};
 });
}
function sameRequest(existing,simId,reason,changes){
 return existing.simulationId===simId&&existing.reason===reason&&Array.isArray(changes)&&JSON.stringify(existing.changes.map(x=>[x.questionId,x.newAlternativeId]).sort())===JSON.stringify(changes.map(x=>[x?.questionId,x?.alternativeId]).sort());
}
async function request(db,a,id,input){
 const reason=reasonOf(input?.reason),requestKey=input?.requestKey;
 if(!validId(requestKey))throw fail("Identificador de solicitação inválido.");
 return transact(db,a,async(tx,live)=>{
  const existing=await tx.institutionAnswerKeyCorrection.findUnique({where:{institutionId_requestKey:{institutionId:live.institution.id,requestKey}}});
  if(existing){if(existing.requestedBy!==live.member.id||!sameRequest(existing,id,reason,input.changes))throw fail("Identificador já utilizado.",409);return {correction:existing};}
  const sim=await scopedSimulation(tx,live,id);
  const changes=parseChanges(sim,input.changes);
  if(await tx.institutionAnswerKeyCorrection.findFirst({where:{institutionId:live.institution.id,simulationId:id,status:"PENDING"}}))throw fail("Já existe uma correção pendente para esta prova.",409);
  const row=await tx.institutionAnswerKeyCorrection.create({data:{institutionId:live.institution.id,simulationId:id,simulationTitle:sim.title,requestKey,requestedBy:live.member.id,requesterName:live.member.name||"Educador",reason,changes}});
  return {correction:row};
 });
}
function auditAttempt(attempt,changes,questionCount){
 const corrected=new Map(changes.map(c=>[c.questionId,c.newAlternativeId]));
 let previousCorrect=0,newCorrect=0;
 for(const answer of attempt.answers){
  const was=answer.alternative?.isCorrect===true;
  previousCorrect+=Number(was);
  newCorrect+=Number(corrected.has(answer.questionId)?answer.alternativeId===corrected.get(answer.questionId):was);
 }
 return {attemptId:attempt.id,previousCorrect,newCorrect,totalQuestions:questionCount};
}
async function decide(db,a,id,input){
 if(!validId(id)||!["APPROVED","REJECTED"].includes(input?.status))throw fail("Decisão inválida.");
 const reason=reasonOf(input.reason);
 return transact(db,a,async(tx,live)=>{
  if(!manager(live))throw fail("Somente a gestão pode decidir.",403);
  const initial=await tx.institutionAnswerKeyCorrection.findFirst({where:{id,institutionId:live.institution.id}});
  if(!initial)throw fail("Solicitação não encontrada.",404);
  if(initial.status!=="PENDING"){if(initial.status===input.status)return {correction:initial};throw fail("Solicitação já decidida.",409);}
  if(input.status==="APPROVED"){
   const sim=await scopedSimulation(tx,live,initial.simulationId);
   const actual=parseChanges(sim,initial.changes.map(c=>({questionId:c.questionId,alternativeId:c.newAlternativeId})));
   if(actual.some((c,i)=>c.oldAlternativeId!==initial.changes[i].oldAlternativeId))throw fail("O gabarito mudou desde o pedido. Rejeite e solicite novamente.",409);
   const foreign={OR:[{institutionId:null},{institutionId:{not:live.institution.id}}]};
   if(await tx.attempt.count({where:{simulationId:sim.id,...foreign}})||await tx.attemptAnswer.count({where:{OR:[{question:{simulationId:sim.id}},{alternative:{question:{simulationId:sim.id}}}],attempt:{OR:[{simulationId:{not:sim.id}},...foreign.OR]}}}))throw fail("Existem tentativas inconsistentes fora deste ambiente. A correção foi interrompida.",409);
   const count=await tx.attempt.count({where:{simulationId:sim.id,institutionId:live.institution.id}});
   let cursor;
   for(;;){
    const attempts=await tx.attempt.findMany({where:{simulationId:sim.id,institutionId:live.institution.id},orderBy:{id:"asc"},take:300,...(cursor?{cursor:{id:cursor},skip:1}:{}),select:{id:true,answers:{select:{questionId:true,alternativeId:true,alternative:{select:{isCorrect:true}}}}}});
    if(!attempts.length)break;
    await tx.institutionAnswerKeyCorrectionResult.createMany({data:attempts.map(x=>({...auditAttempt(x,actual,sim.questions.length),correctionId:id}))});
    cursor=attempts.at(-1).id;
   }
   for(const c of actual){
    await tx.alternative.updateMany({where:{questionId:c.questionId,question:{simulationId:sim.id},isCorrect:true},data:{isCorrect:false}});
    await tx.alternative.update({where:{id:c.newAlternativeId},data:{isCorrect:true}});
   }
   await tx.simulation.update({where:{id:sim.id},data:{updatedAt:new Date()}});
   const result=await tx.institutionAnswerKeyCorrection.updateMany({where:{id,institutionId:live.institution.id,status:"PENDING"},data:{status:input.status,reviewedBy:live.member.id,reviewerName:live.member.name,reviewReason:reason,reviewedAt:new Date(),affectedAttempts:count}});
   if(result.count!==1)throw fail("Solicitação já decidida.",409);
  }else{
   const result=await tx.institutionAnswerKeyCorrection.updateMany({where:{id,institutionId:live.institution.id,status:"PENDING"},data:{status:input.status,reviewedBy:live.member.id,reviewerName:live.member.name,reviewReason:reason,reviewedAt:new Date()}});
   if(result.count!==1)throw fail("Solicitação já decidida.",409);
  }
  return {correction:await tx.institutionAnswerKeyCorrection.findUnique({where:{id}})};
 });
}
async function list(db,a,query={}){
 guard(a);
 const where={institutionId:a.institution.id,...(!manager(a)?{requestedBy:a.member.id}:{})};
 if(["PENDING","APPROVED","REJECTED"].includes(query.status))where.status=query.status;
 const page=Math.max(1,Math.min(100000,parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const [items,total]=await db.$transaction([db.institutionAnswerKeyCorrection.findMany({where,orderBy:[{createdAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),db.institutionAnswerKeyCorrection.count({where})]);
 return {items,total,page,pageSize};
}
async function listResults(db,a,id,query={}){
 guard(a);
 if(!manager(a))throw fail("Acesso negado.",403);
 const correction=await db.institutionAnswerKeyCorrection.findFirst({where:{id,institutionId:a.institution.id,status:"APPROVED"},select:{id:true}});
 if(!correction)throw fail("Solicitacao nao encontrada.",404);
 const where={correctionId:id};
 const page=Math.max(1,Math.min(100000,parseInt(query.page,10)||1)),pageSize=[30,50,100].includes(Number(query.pageSize))?Number(query.pageSize):30;
 const [items,total]=await db.$transaction([db.institutionAnswerKeyCorrectionResult.findMany({where,orderBy:{id:"asc"},skip:(page-1)*pageSize,take:pageSize}),db.institutionAnswerKeyCorrectionResult.count({where})]);
 return {items,total,page,pageSize};
}
module.exports={request,decide,list,listResults,parseChanges,auditAttempt};
