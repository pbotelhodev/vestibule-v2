const {contextFor}=require("./InstitutionPortalAuthService");
const {trialInfo,activeInstitutionAccess,effectiveInstitutionModules,simulationSource}=require("./institutionContract");
const {requireWrite,teacherScope}=require("./InstitutionSimulationService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const manager=a=>["ADMIN","MANAGER"].includes(a.member.role);
const validId=v=>typeof v==="string"&&v.length>0&&v.length<=120;
const reasonOf=v=>{if(typeof v!=="string"||!v.trim()||v.trim().length>500)throw fail("Informe uma justificativa de até 500 caracteres.");return v.trim();};
function guard(a){if(!a?.member||!a?.institution?.id||a.member.institutionId!==a.institution.id||!a.member.active||a.institution.status!=="ACTIVE"||!["TEACHER","MANAGER","ADMIN"].includes(a.member.role))throw fail("Acesso negado.",403);if(trialInfo(a.contract).status==="EXPIRED"&&(!activeInstitutionAccess(a.contract)||!["OWN","BOTH"].includes(simulationSource(effectiveInstitutionModules(a.contract)))))throw fail("O período de teste terminou.",403);}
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
function correctedText(value,max,optional=false){
 if(typeof value!=="string"||value.trim().length>max||(!optional&&!value.trim())||/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value))throw fail("Texto de correção inválido.");
 return value.trim();
}
const keyChanged=c=>c.oldAlternativeId!==c.newAlternativeId;
function parseChanges(sim,changes){
 if(!Array.isArray(changes)||!changes.length||changes.length>sim.questions.length)throw fail("Selecione as questões a corrigir.");
 const seen=new Set();
 return changes.map(value=>{
  if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).some(k=>!["questionId","alternativeId","statement","statementAfterImage","alternatives"].includes(k)))throw fail("Correção inválida.");
  const {questionId,alternativeId}=value;
  const q=sim.questions.find(q=>q.id===questionId),old=q?.alternatives.filter(x=>x.isCorrect);
  if(!q||old.length!==1||seen.has(q.id))throw fail("Questão inválida ou repetida.");
  const next=alternativeId==null||alternativeId===""?old[0]:q.alternatives.find(x=>x.id===alternativeId);
  if(!next)throw fail("Alternativa inválida.");
  seen.add(q.id);
  const changes={questionId:q.id,order:q.order,oldAlternativeId:old[0].id,oldLetter:old[0].letter,newAlternativeId:next.id,newLetter:next.letter};
  if(Object.hasOwn(value,"statement")){
   const text=correctedText(value.statement,30000);
   if(text!==q.statement)changes.statementChange={oldText:q.statement,newText:text};
  }
  if(Object.hasOwn(value,"statementAfterImage")){
   const text=correctedText(value.statementAfterImage,30000,true);
   if(text!==(q.statementAfterImage||""))changes.afterImageChange={oldText:q.statementAfterImage||"",newText:text};
  }
  if(Object.hasOwn(value,"alternatives")){
   if(!Array.isArray(value.alternatives)||value.alternatives.length>q.alternatives.length)throw fail("Alternativas inválidas.");
   const ids=new Set(),edits=[];
   for(const alt of value.alternatives){
    if(!alt||typeof alt!=="object"||Object.keys(alt).some(k=>!["id","text"].includes(k))||ids.has(alt.id))throw fail("Alternativa inválida ou repetida.");
    const prior=q.alternatives.find(a=>a.id===alt.id);
    if(!prior)throw fail("Alternativa inválida.");
    ids.add(alt.id);
    const text=correctedText(alt.text,10000,Boolean(prior.imageUrl));
    if(text!==(prior.text||""))edits.push({id:prior.id,letter:prior.letter,oldText:prior.text||"",newText:text});
   }
   if(edits.length)changes.alternativeChanges=edits.sort((a,b)=>a.id.localeCompare(b.id));
  }
  if(!keyChanged(changes)&&!changes.statementChange&&!changes.afterImageChange&&!changes.alternativeChanges)throw fail("Nenhuma alteração identificada na questão.");
  return changes;
 });
}
function requestChanges(stored){
 return stored.map(c=>({questionId:c.questionId,...(keyChanged(c)?{alternativeId:c.newAlternativeId}:{}),...(c.statementChange?{statement:c.statementChange.newText}:{}),...(c.afterImageChange?{statementAfterImage:c.afterImageChange.newText}:{}),...(c.alternativeChanges?{alternatives:c.alternativeChanges.map(a=>({id:a.id,text:a.newText}))}:{})}));
}
function requestSignature(changes){
 if(!Array.isArray(changes))return null;
 return JSON.stringify(changes.map(c=>({questionId:c?.questionId,alternativeId:c?.alternativeId||null,statement:typeof c?.statement==="string"?c.statement.trim():null,statementAfterImage:typeof c?.statementAfterImage==="string"?c.statementAfterImage.trim():null,alternatives:Array.isArray(c?.alternatives)?c.alternatives.map(a=>({id:a?.id,text:typeof a?.text==="string"?a.text.trim():null})).sort((a,b)=>String(a.id).localeCompare(String(b.id))):[]})).sort((a,b)=>String(a.questionId).localeCompare(String(b.questionId))));
}
function sameRequest(existing,simId,reason,changes){
 return existing.simulationId===simId&&existing.reason===reason&&requestSignature(requestChanges(existing.changes))===requestSignature(changes);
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
 const corrected=new Map(changes.filter(keyChanged).map(c=>[c.questionId,c.newAlternativeId]));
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
   let actual;
   try{actual=parseChanges(sim,requestChanges(initial.changes));}catch{throw fail("A avaliação mudou desde o pedido. Rejeite e solicite novamente.",409);}
   const stable=value=>JSON.stringify(value,stableKeys(value));
   function stableKeys(value){const keys=new Set();const visit=v=>{if(v&&typeof v==="object"){if(Array.isArray(v))v.forEach(visit);else Object.keys(v).forEach(k=>{keys.add(k);visit(v[k]);});}};visit(value);return [...keys].sort();}
   if(stable(actual)!==stable(initial.changes))throw fail("A avaliação mudou desde o pedido. Rejeite e solicite novamente.",409);
   const foreign={OR:[{institutionId:null},{institutionId:{not:live.institution.id}}]};
   if(await tx.attempt.count({where:{simulationId:sim.id,...foreign}})||await tx.attemptAnswer.count({where:{OR:[{question:{simulationId:sim.id}},{alternative:{question:{simulationId:sim.id}}}],attempt:{OR:[{simulationId:{not:sim.id}},...foreign.OR]}}}))throw fail("Existem tentativas inconsistentes fora deste ambiente. A correção foi interrompida.",409);
   const recalculate=actual.some(keyChanged);
   const count=recalculate?await tx.attempt.count({where:{simulationId:sim.id,institutionId:live.institution.id}}):0;
   let cursor;
   if(recalculate)for(;;){
    const attempts=await tx.attempt.findMany({where:{simulationId:sim.id,institutionId:live.institution.id},orderBy:{id:"asc"},take:300,...(cursor?{cursor:{id:cursor},skip:1}:{}),select:{id:true,answers:{select:{questionId:true,alternativeId:true,alternative:{select:{isCorrect:true}}}}}});
    if(!attempts.length)break;
    await tx.institutionAnswerKeyCorrectionResult.createMany({data:attempts.map(x=>({...auditAttempt(x,actual,sim.questions.length),correctionId:id}))});
    cursor=attempts.at(-1).id;
   }
   for(const c of actual){
    if(keyChanged(c)){
     await tx.alternative.updateMany({where:{questionId:c.questionId,question:{simulationId:sim.id},isCorrect:true},data:{isCorrect:false}});
     await tx.alternative.update({where:{id:c.newAlternativeId},data:{isCorrect:true}});
    }
    if(c.statementChange||c.afterImageChange)await tx.question.update({where:{id:c.questionId},data:{...(c.statementChange?{statement:c.statementChange.newText}:{}),...(c.afterImageChange?{statementAfterImage:c.afterImageChange.newText||null}:{})}});
    for(const alt of c.alternativeChanges||[])await tx.alternative.update({where:{id:alt.id},data:{text:alt.newText}});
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
