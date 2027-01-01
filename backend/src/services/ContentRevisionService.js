'use strict';
const {createHash,createHmac,timingSafeEqual}=require('node:crypto');
const err=(message,statusCode=409)=>Object.assign(Error(message),{statusCode,status:statusCode});
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
const hash=v=>createHash('sha256').update(JSON.stringify(stable(v))).digest('hex');
const eq=(a,b)=>hash(a)===hash(b);
const pick=(v,keys)=>Object.fromEntries(keys.map(k=>[k,v[k]??null]));
const QUESTION=['id','order','statement','imageUrl','imageCaption','imageAlt','statementAfterImage','subject','topic','enemItemRef'];
const ALTERNATIVE=['id','letter','text','imageUrl','imageCaption','isCorrect'];
const META=['title','description','subject','enemYear','timePerQuestionsSecond','totalTimeSeconds','references'];
const own=(obj,key)=>Object.hasOwn(obj,key);
const allowed=(sim)=>sim&&sim.ownerInstitutionId==null&&sim.createdByInstitutionMemberId==null&&sim.audienceClassId==null&&sim.enemYear!=null;
function snapshot(sim){
 if(!allowed(sim)||!Array.isArray(sim.questions)||!sim.questions.length)throw err('Revisão permitida somente para prova ENEM pública independente.');
 const result={...pick(sim,META),references:sim.references??[],questions:[...sim.questions].sort((a,b)=>a.order-b.order).map(q=>({...pick(q,QUESTION),alternatives:[...q.alternatives].sort((a,b)=>a.letter.localeCompare(b.letter)).map(a=>pick(a,ALTERNATIVE))}))};
 validatePayload(result);return result;
}
function validatePayload(p){
 if(!p||Object.keys(p).some(k=>![...META,'questions'].includes(k))||!Array.isArray(p.questions)||!p.questions.length||p.questions.length>300)throw err('Snapshot inválido.');
 const isText=v=>typeof v==='string'&&!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(v);
 const seen=new Set(),alts=new Set();
 for(const [idx,q] of p.questions.entries()){
  if(Object.keys(q).some(k=>![...QUESTION,'alternatives'].includes(k))||q.imageUrl!=null&&typeof q.imageUrl!=='string'||!q.id||seen.has(q.id)||q.order!==idx+1||!isText(q.statement)||q.statement.length>30000||q.statementAfterImage!=null&&(!isText(q.statementAfterImage)||q.statementAfterImage.length>30000)||(!q.statement.trim()&&!(q.imageUrl&&q.statementAfterImage?.trim())))throw err('Enunciado inválido na revisão.');
  seen.add(q.id);
  for(const k of ['imageCaption','imageAlt'])if(q[k]!=null&&(!isText(q[k])||q[k].length>500))throw err('Legenda inválida.');
  if(!Array.isArray(q.alternatives)||q.alternatives.length!==5||q.alternatives.filter(a=>a.isCorrect===true).length!==1)throw err('Gabarito inválido.');
  for(const [i,a] of q.alternatives.entries()){
   if(Object.keys(a).some(k=>!ALTERNATIVE.includes(k))||a.imageUrl!=null&&typeof a.imageUrl!=='string'||!a.id||alts.has(a.id)||a.letter!=='ABCDE'[i]||typeof a.isCorrect!=='boolean'||!isText(a.text)||a.text.length>10000||!a.text.trim()&&!a.imageUrl||a.imageCaption!=null&&(!isText(a.imageCaption)||a.imageCaption.length>500))throw err('Alternativa inválida.');
   alts.add(a.id);
  }
 }
 return p;
}
const invariant=p=>({meta:pick(p,META),questions:p.questions.map(q=>({...pick(q,['id','order','subject','topic','enemItemRef']),alternatives:q.alternatives.map(a=>pick(a,['id','letter','isCorrect'])),media:[q.imageUrl,...q.alternatives.map(a=>a.imageUrl)].filter(Boolean).sort()}))});
function assertPresentationOnly(base,updated){validatePayload(updated);if(!eq(invariant(base),invariant(updated)))throw err('Revisão não pode alterar metadados, IDs, gabarito, TRI ou conjunto de mídias da questão.');return updated;}
function applyProposals(base,proposals){const out=structuredClone(base);
 const permitted=['statement','imageUrl','imageCaption','imageAlt','statementAfterImage','alternatives'];
 for(const p of proposals){const q=out.questions.find(q=>q.id===p.questionId);if(!q||!p.before||!p.after)throw err('Questão não vinculada.');
  for(const [k,v] of Object.entries(p.before)){if(!permitted.includes(k))throw err('Campo de proposta inválido.');if(k==='alternatives'){for(const [i,a] of v.entries()){if(!eq(pick(q.alternatives[i],Object.keys(a)),a))throw err('Alternativa base divergiu.');}}else if(!eq(q[k],v))throw err('Questão base divergiu.');}
  for(const [k,v] of Object.entries(p.after)){if(!permitted.includes(k))throw err('Campo de proposta inválido.');if(k==='alternatives'){q.alternatives=q.alternatives.map((a,i)=>({...a,...v[i]}));}else q[k]=v;}
 }
 return assertPresentationOnly(base,out);
}
function requireModels(db){if(!db?.simulationContentHead){if(typeof db?.$connect==='function'||process.env.VESTIBULE_CONTENT_REVISION_REQUIRED==='1')throw err('Cliente Prisma de revisão indisponível.',503);return false;}return true;}
async function getHead(db,simulationId){return requireModels(db)?await db.simulationContentHead.findUnique({where:{simulationId}}):null;}
function readRevision(r,simId){if(!r||r.simulationId!==simId||r.contentHash!==hash(r.payload))throw err('Revisão de conteúdo indisponível.',409);return validatePayload(r.payload);}
async function getRevision(db,id,simId){if(!requireModels(db))throw err('Revisão de conteúdo indisponível.',503);const r=await db.simulationContentRevision.findUnique({where:{id}});readRevision(r,simId);return r;}
function secret(env=process.env){const s=env.VESTIBULE_CONTENT_REVISION_SECRET;if(typeof s!=='string'||Buffer.byteLength(s)<32)throw err('Serviço de revisão indisponível.',503);return s;}
const sign=(claims,key)=>{const raw=Buffer.from(JSON.stringify(claims)).toString('base64url');return raw+'.'+createHmac('sha256',key).update(raw).digest('base64url');};
function issue({userId,simulationId,revisionId,institutionId=null},env=process.env,now=Date.now()){
 if(!userId||!simulationId||!revisionId)throw err('Contexto de revisão inválido.');
 // Exams can be configured up to 24 hours; bounded grace for a started attempt.
 return sign({v:1,userId,simulationId,revisionId,institutionId,iat:now,exp:now+26*3600000},secret(env));
}
function verify(token,scope,env=process.env,now=Date.now()){
 if(typeof token!=='string'||token.length>2048||!/^[-_A-Za-z0-9]+\.[-_A-Za-z0-9]+$/.test(token))throw err('Atualize o simulado para validar a edição da prova.');
 const [raw,sig]=token.split('.'),actual=Buffer.from(sig,'base64url'),expected=createHmac('sha256',secret(env)).update(raw).digest();
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))throw err('Edição de prova inválida.');
 let c;try{c=JSON.parse(Buffer.from(raw,'base64url'));}catch{throw err('Edição de prova inválida.');}
 if(c.v!==1||c.userId!==scope.userId||c.simulationId!==scope.simulationId||c.institutionId!==(scope.institutionId??null)||!c.revisionId||!Number.isSafeInteger(c.iat)||!Number.isSafeInteger(c.exp)||c.exp-c.iat!==26*3600000||now<c.iat-60000||now>=c.exp)throw err('Edição de prova inválida ou expirada.');
 return c;
}
function projectedExam(exam,r){const p=readRevision(r,exam.id);return {...exam,...pick(p,META),questions:p.questions.map(q=>({...pick(q,QUESTION.filter(k=>k!=='enemItemRef')),alternatives:q.alternatives.map(a=>pick(a,ALTERNATIVE.filter(k=>k!=='isCorrect')))}))};}
async function examFor(db,exam,scope,opts={}){
 const head=await getHead(db,exam.id);if(!head)return exam;
 if(!allowed(opts.metadata||exam))throw err('Revisão não autorizada.',403);
 if(!head.activeRevisionId)throw err('Revisão indisponível.',503);
 const supplied=opts.token?verify(opts.token,scope,opts.env,opts.now):null;
 const r=await getRevision(db,supplied?.revisionId||head.activeRevisionId,exam.id);
 const baseline=await getRevision(db,head.baselineRevisionId,exam.id);assertPresentationOnly(readRevision(baseline,exam.id),readRevision(r,exam.id));
 // An old authorized token retains exact revision; never mint a different token after activation.
 const token=opts.token||issue({...scope,revisionId:r.id},opts.env,opts.now);
 return {...projectedExam(exam,r),contentRevisionId:r.id,contentRevisionToken:token};
}
async function resolveSubmission(db,simulation,scope,token,opts={}){
 const head=await getHead(db,simulation.id);
 if(!head){if(token)throw err('Prova de revisão não disponível.');return null;}
 if(!allowed(simulation))throw err('Revisão não autorizada.',403);
 // During baseline rollout only, unversioned old clients may submit the approved known baseline.
 const claims=token?verify(token,scope,opts.env,opts.now):null;
 if(!claims&&head.requireToken)throw err('Atualize o simulado para validar a edição da prova.');
 const r=await getRevision(db,claims?.revisionId||head.baselineRevisionId,simulation.id);
 const baseline=await getRevision(db,head.baselineRevisionId,simulation.id);assertPresentationOnly(readRevision(baseline,simulation.id),readRevision(r,simulation.id));
 if(!claims&&!head.requireToken&&r.id!==head.activeRevisionId)throw err('Compatibilidade de revisão inconsistente.');
 return r;
}
function bindResult(attempt){if(!attempt.contentRevisionId)return attempt;const p=readRevision(attempt.contentRevision,attempt.simulationId);return {...attempt,simulation:{...attempt.simulation,...pick(p,META),questions:p.questions}};}
module.exports={snapshot,hash,assertPresentationOnly,applyProposals,validatePayload,readRevision,getHead,getRevision,issue,verify,projectedExam,examFor,resolveSubmission,bindResult,allowed};
