const {effectivePlan}=require("./subscriptionPeriod");
const {schoolContext}=require("./SchoolStudentService");
const {contextFor}=require("./InstitutionPortalAuthService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const themes=require("./essayThemes");
const themeById=new Map(themes.map(t=>[t.id,t]));
const {createHash}=require("node:crypto");
const cloud=require("./EssayCloudflareProvider");
const {criteria,normalizedFeedback,feedbackFormat,messagesFor}=require("./EssayFeedbackRubric");
const validKey=x=>typeof x==="string"&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
// The local provider is intentionally loopback-only and never implicitly routes to cloud.
const localAI=()=>{
 const model=process.env.ESSAY_AI_LOCAL_MODEL?.trim(),raw=process.env.ESSAY_AI_LOCAL_URL||"http://127.0.0.1:1234/v1";
 if(process.env.ESSAY_AI_ENABLED!=="true"||!(process.env.ESSAY_AI_PROVIDER==="local"||process.env.ESSAY_AI_PROVIDER==="cloudflare"&&process.env.ESSAY_AI_FALLBACK_LOCAL==="true")||process.env.ESSAY_AI_LOCAL_VALIDATED!=="true"||!model||/cloud/i.test(model))return null;
 try{const url=new URL(raw);if(url.protocol!=="http:"||!["127.0.0.1","localhost","[::1]"].includes(url.hostname)||url.username||url.password||url.search||url.hash||!/^\/v1\/?$/.test(url.pathname))return null;return {model,url:url.href.replace(/\/$/,"")};}catch{return null;}
};
const aiReady=()=>Boolean(cloud.config()||localAI());
async function localAvailable(){
 const config=localAI();if(!config)return false;
 try{const r=await fetch(config.url+"/models",{signal:AbortSignal.timeout(1500),redirect:"error"});return r.ok&&(await r.json()).data?.some(x=>x.id===config.model)===true;}catch{return false;}
}
async function studentScope(db,identity,tenant,school,aiOnly=false){
 const student=await db.student.findUnique({where:{id:identity?.id}});
 if(!student||student.role!=="STUDENT"||student.status!=="ACTIVE"||student.deletedAt)throw fail("Acesso não autorizado.",403);
 const schoolAccount=student.accountScope?.startsWith("SCHOOL:")||student.studentType==="INSTITUTIONAL"&&Boolean(student.institutionCode);
 if(school){
  if(!tenant||!schoolAccount||student.schoolProfilePending)throw fail("Recurso indisponível.",403);
  const ctx=await schoolContext(db,student,tenant);
  if(ctx.status!=="APPROVED"||!ctx.contractActive||!ctx.modules.some(id=>id==="redacao"||id==="redacao_ia"))throw fail("Redação indisponível no ambiente escolar.",403);
  if(aiOnly&&!ctx.modules.includes("redacao_ia"))throw fail("A correção por IA não está habilitada nesta instituição.",403);
  return {studentId:student.id,institutionId:ctx.school.id};
 }
 if(tenant||schoolAccount||effectivePlan(student)!=="premium")throw fail("A redação está disponível no plano Premium.",403);
 return {studentId:student.id,institutionId:null};
}
async function providerAvailable(){
 const c=cloud.config();
 if(c&&cloud.quotaAvailable(c))return true;
 return Boolean(await localAvailable());
}
function providerDisclosure(){return {aiProvider:cloud.config()?"cloudflare":localAI()?"local":null,aiFallbackLocal:!!(cloud.config()&&localAI())};}
async function aiEntitled(db,identity,tenant,school){
 if(!school)return true;
 try{await studentScope(db,identity,tenant,school,true);return true;}catch(e){if(e.status===403)return false;throw e;}
}
const exactPilotIds=key=>new Set(String(process.env[key]||"").split(",").map(x=>x.trim()).filter(x=>/^[A-Za-z0-9_-]{1,128}$/.test(x)));
function pilotCloud(identity,tenant,school,essayId){
 // Pilot never enables public availability; both exact account and reviewed synthetic essay must be approved.
 if(aiReady()||process.env.ESSAY_AI_PILOT_ENABLED!=="true"||process.env.ESSAY_AI_PILOT_VALIDATED!=="true"||tenant||school||!exactPilotIds("ESSAY_AI_PILOT_STUDENT_IDS").has(identity?.id)||!exactPilotIds("ESSAY_AI_PILOT_ESSAY_IDS").has(essayId))return null;
 return cloud.config({validationProbe:true});
}
async function aiStatus(db,identity,tenant,school,essayId=null){
 const pilot=pilotCloud(identity,tenant,school,essayId);
 if(pilot)return {aiConfigured:true,aiAvailable:cloud.quotaAvailable(pilot),aiProvider:"cloudflare",aiFallbackLocal:false,aiPilot:true};
 const configured=aiReady();
 if(!configured)return {aiConfigured:false,aiAvailable:false,aiProvider:null,aiFallbackLocal:false};
 const entitled=await aiEntitled(db,identity,tenant,school);
 if(!entitled)return {aiConfigured:false,aiAvailable:false,aiProvider:null,aiFallbackLocal:false};
 return {...providerDisclosure(),aiConfigured:configured,aiAvailable:await providerAvailable()};
}
function pagination(q={}){const page=Math.max(1,Math.min(100000,parseInt(q.page,10)||1)),pageSize=[30,50,100].includes(Number(q.pageSize))?Number(q.pageSize):30;return {page,pageSize,skip:(page-1)*pageSize};}
const summarySelect={id:true,themeId:true,themeTitle:true,status:true,score:true,reviewSource:true,aiNextAttemptAt:true,submittedAt:true,reviewedAt:true,updatedAt:true,createdAt:true};
const brazilDate=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"});
function dayKey(date=new Date()){const parts=Object.fromEntries(brazilDate.formatToParts(date).map(p=>[p.type,p.value]));return [parts.year,parts.month,parts.day].join("-");}
function digest(value){return createHash("sha256").update(value).digest("hex");}
const MAX_DAILY_ATTEMPTS=5;
function dailyKey(scope,date=dayKey(),attempt=1){const base="daily-"+date+"-"+digest(scope.institutionId||"personal").slice(0,16);return attempt===1?base:base+"-r"+attempt;}
async function currentDaily(tx,scope,date){
 let item=null,attempt=0;
 for(let n=1;n<=MAX_DAILY_ATTEMPTS;n++){
  const current=await tx.essaySubmission.findUnique({where:{studentId_clientKey:{studentId:scope.studentId,clientKey:dailyKey(scope,date,n)}}});
  if(!current){if(n===1)continue;break;}
  if(current.institutionId!==scope.institutionId)break;
  item=current;attempt=n;
 }
 return {item,attempt};
}
function themeFor(id){return themeById.get(id)||null;}
function selectTheme(scope,date,history){
 // Rebuild the current cycle in chronological order; the pool resets only after every theme has appeared.
 const used=new Set();
 for(const row of [...history].reverse()){if(!themeFor(row.themeId))continue;if(used.size===themes.length)used.clear();used.add(row.themeId);}
 let pool=themes.filter(t=>!used.has(t.id));
 if(!pool.length)pool=themes.filter(t=>t.id!==history[0]?.themeId);
 const seed=digest(JSON.stringify([scope.studentId,scope.institutionId,date]));
 return pool[Number.parseInt(seed.slice(0,12),16)%pool.length];
}
async function dailyAssignment(tx,scope,date){
 const key=dailyKey(scope,date);
 const {item:existing}=await currentDaily(tx,scope,date);
 if(existing)return existing;
 const history=await tx.essaySubmission.findMany({where:scope,select:{id:true,themeId:true,clientKey:true,status:true,submittedAt:true},orderBy:[{createdAt:"desc"},{id:"asc"}]});
 // A submission from the old workspace made today also uses today's allowance.
 const legacy=history.find(x=>x.submittedAt&&dayKey(new Date(x.submittedAt))===date);
 if(legacy)return tx.essaySubmission.findFirst({where:{...scope,id:legacy.id}});
 const theme=selectTheme(scope,date,history);
 return tx.essaySubmission.create({data:{...scope,clientKey:key,themeId:theme.id,themeTitle:theme.title,status:"DRAFT",body:""}});
}
function conflict(e){if(["P2002","P2034"].includes(e.code))throw fail("Atualize a página e tente novamente.",409);throw e;}
async function list(db,identity,tenant,school,q){
 const scope=await studentScope(db,identity,tenant,school),{page,pageSize,skip}=pagination(q),date=dayKey();
 let output;
 for(let attempt=0;attempt<3;attempt++){
  try{output=await db.$transaction(async tx=>{
   const item=await dailyAssignment(tx,scope,date);
   // The daily assignment is persisted before writing, but a blank untouched assignment is not a history entry.
   const historyWhere={...scope,archivedAt:null,OR:[{status:{not:"DRAFT"}},{body:{not:""}}]};
   const [items,total]=await Promise.all([tx.essaySubmission.findMany({where:historyWhere,select:summarySelect,orderBy:[{updatedAt:"desc"},{id:"asc"}],skip,take:pageSize}),tx.essaySubmission.count({where:historyWhere})]);
   const theme=themeFor(item.themeId)||{id:item.themeId,title:item.themeTitle,prompt:""};
   return {items,total,page,pageSize,themeCount:themes.length,themes:[theme],daily:{date,clientKey:item.clientKey,itemId:item.archivedAt?null:item.id,status:item.archivedAt?"ARCHIVED":item.status,theme}};
  },{isolationLevel:"Serializable"});break;}catch(e){if(!["P2002","P2034"].includes(e.code)||attempt===2)conflict(e);}
 }
 return {...output,criteria,...await aiStatus(db,identity,tenant,school)};
}
const publicEssay=item=>{if(!item)return item;const {archivedAt,archivedBy,archiveReason,...publicItem}=item;return publicItem;};
async function read(db,identity,tenant,school,id){
 const scope=await studentScope(db,identity,tenant,school);const item=await db.essaySubmission.findFirst({where:{...scope,id,archivedAt:null}});
 if(!item)throw fail("Redação não encontrada.",404);
 const today=await currentDaily(db,scope,dayKey());
 return {item:publicEssay(item),theme:themeFor(item.themeId),isToday:today.item?.id===item.id,criteria,...await aiStatus(db,identity,tenant,school,item.id)};
}
// Explicit per-essay authorization is persisted atomically with submission.
const privateText=body=>/[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b(?:\+55\s*)?\(?\d{2}\)?\s*9?\d{4}[-\s]?\d{4}\b/i.test(body);
async function queueConsent(db,identity,tenant,school,item,input){
 const features=await aiStatus(db,identity,tenant,school,item.id);
 if(!features.aiConfigured||!features.aiProvider)throw fail("A avaliação por IA não está configurada.",503);
 if(input?.consent!==true||input?.provider!==features.aiProvider)throw fail("Autorize a avaliação e confirme o provedor antes de enviar.",400);
 if(features.aiProvider==="cloudflare"&&(input.cloudConsent!==true||input.adultConfirmed!==true))throw fail("A avaliação na nuvem exige autorização do estudante maior de idade.",400);
 if(features.aiProvider==="cloudflare"&&privateText(item.body))throw fail("Remova e-mails, telefones ou documentos pessoais do texto antes de solicitar avaliação por IA.",400);
 await studentScope(db,identity,tenant,school,school);
 return {aiConsentAt:new Date(),aiConsentProvider:features.aiProvider,aiNextAttemptAt:new Date(),aiAttemptCount:0};
}
async function save(db,identity,tenant,school,input){
 const {clientKey,themeId,body,submit=false}=input||{};
 const theme=themeFor(themeId);
 if(!validKey(clientKey)||!theme||typeof body!=="string"||body.length>18000||typeof submit!=="boolean")throw fail("Redação inválida.");
 if(submit&&!body.trim())throw fail("Escreva sua redação antes de enviar.");
 return db.$transaction(async tx=>{
  const scope=await studentScope(tx,identity,tenant,school);
  const date=dayKey();
  const {item:current}=await currentDaily(tx,scope,date);
  if(clientKey!==current?.clientKey)throw fail("Somente a tentativa atual de hoje pode ser editada.",409);
  if(!current||current.archivedAt)throw fail("A redação de hoje está indisponível.",409);
  if(current&&(current.institutionId!==scope.institutionId||current.themeId!==themeId))throw fail("Rascunho inválido.",409);
  if(current&&current.status!=="DRAFT"){
   if(submit&&current.body===body)return {item:publicEssay(current),isToday:true};
   throw fail("A redação enviada não pode ser alterada.",409);
  }
  if(submit&&!school&&process.env.ESSAY_AI_REQUIRE_AUTO==="true"&&input.autoCorrection!==true)throw fail("Confirme o envio para correção por IA.",400);
   const queue=submit&&input.autoCorrection===true?await queueConsent(tx,identity,tenant,school,{...current,body},input):{};
  const values={body,status:submit?"PENDING":"DRAFT",submittedAt:submit?new Date():null,...queue};
  const changed=await tx.essaySubmission.updateMany({where:{...scope,id:current.id,status:"DRAFT",archivedAt:null},data:values});
  if(!changed.count)throw fail("A redação foi enviada em outra sessão.",409);
  return {item:publicEssay(await tx.essaySubmission.findUnique({where:{id:current.id}})),isToday:true};
 },{isolationLevel:"Serializable"}).catch(e=>{if(["P2002","P2034"].includes(e.code))throw fail("Atualize a página e tente novamente.",409);throw e;});
}
async function enqueue(db,identity,tenant,school,id,input){
 const scope=await studentScope(db,identity,tenant,school,school);
 const item=await db.essaySubmission.findFirst({where:{...scope,id,archivedAt:null}});
 if(!item)throw fail("Redação não encontrada.",404);
 if(item.status==="REVIEWED"||item.aiNextAttemptAt)return read(db,identity,tenant,school,id);
 if(item.status!=="PENDING"&&!(item.status==="REVIEWING"&&item.updatedAt<new Date(Date.now()-120000)))throw fail("Envie a redação primeiro.",409);
 const data=await queueConsent(db,identity,tenant,school,item,input);
 await db.essaySubmission.updateMany({where:{...scope,id,status:item.status,updatedAt:item.updatedAt,archivedAt:null,aiNextAttemptAt:null},data:{...data,status:"PENDING"}});
 return read(db,identity,tenant,school,id);
}
let activeLocalCorrections=0;
async function localProvider(item,timeout=90000){
 const config=localAI();if(!config)throw fail("Correção indisponível.",503);
 const r=await fetch(config.url+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json"},redirect:"error",signal:AbortSignal.timeout(timeout),body:JSON.stringify({model:config.model,temperature:0.1,response_format:feedbackFormat,max_tokens:1800,stream:false,messages:messagesFor(item)})});
 if(!r.ok)throw fail("Correção indisponível. Tente novamente mais tarde.",503);
 const result=await r.json();return normalizedFeedback(JSON.parse(result.choices[0].message.content),item.body);
}
async function provider(item){
 const c=cloud.config();
 if(c){
  try{return normalizedFeedback(await cloud.run(c,messagesFor(item),feedbackFormat),item.body);}
  catch(e){if(!e.retryable||!await localAvailable())throw e;return localProvider(item,60000);}
 }
 // If the configured cloud is not ready, do not enable a local contingency unless explicitly configured and validated.
 return localProvider(item);
}
async function correctAI(db,identity,tenant,school,id,input,run=provider){
 const scope=await studentScope(db,identity,tenant,school,school);
 if(input?.consent!==true)throw fail("É necessário autorizar o processamento do texto para correção.");
 const pilot=pilotCloud(identity,tenant,school,id);
 if((cloud.config()||pilot)&&(input?.cloudConsent!==true||input?.adultConfirmed!==true))throw fail("É necessário autorizar o envio do texto à Cloudflare para correção pedagógica.");
 if(pilot?run===provider&&!cloud.quotaAvailable(pilot):!aiReady()||run===provider&&!await providerAvailable())throw fail("A correção automática ainda não está disponível.",503);
 const item=await db.essaySubmission.findFirst({where:{...scope,id,archivedAt:null}});
 if(!item)throw fail("Redação não encontrada.",404);
 if(item.status==="REVIEWED")return {item:publicEssay(item)};
 if((cloud.config()||pilot)&&privateText(item.body))throw fail("Remova informações pessoais do texto antes de solicitar avaliação.",400);
 if(item.status==="DRAFT")throw fail("Envie a redação primeiro.",409);
 // CPU-only hosting: keep the pending row retryable rather than starting simultaneous inference.
 if(activeLocalCorrections>=1)throw fail("A correção está ocupada. Sua redação permanece aguardando.",503);
 activeLocalCorrections++;
 try{
 const claim=await db.essaySubmission.updateMany({where:{...scope,id,archivedAt:null,OR:[{status:"PENDING"},{status:"REVIEWING",updatedAt:{lt:new Date(Date.now()-120000)}}]},data:{status:"REVIEWING"}});
 if(!claim.count)throw fail("A correção já está em andamento.",409);
 try{
  const result=pilot&&run===provider?normalizedFeedback(await cloud.run(pilot,messagesFor(item),feedbackFormat),item.body):await run(item);
  await db.essaySubmission.updateMany({where:{...scope,id,status:"REVIEWING",archivedAt:null},data:{...result,status:"REVIEWED",reviewSource:"AI",reviewedAt:new Date(),aiNextAttemptAt:null}});
 }catch(e){await db.essaySubmission.updateMany({where:{...scope,id,status:"REVIEWING",archivedAt:null},data:{status:"PENDING"}});throw fail("Não foi possível corrigir agora. A redação permanece na fila.",503);}
 return read(db,identity,tenant,school,id);
 }finally{activeLocalCorrections--;}
}
async function reviewerScope(db,actor){
 const live=await contextFor(db,actor.member.id,actor.institution.id);
 if(!live||!live.contract.active||!live.contract.moduleIds.some(id=>id==="redacao"||id==="redacao_ia")||!(["ADMIN","MANAGER"].includes(live.member.role)||live.member.role==="TEACHER"&&live.member.subjects.includes("PORTUGUES")))throw fail("Redação indisponível para este perfil.",403);
 return {institutionId:live.institution.id,student:{},live};
}
async function eligibleIds(db,ctx){const memberships=await db.institutionMembershipRequest.findMany({where:{institutionId:ctx.institutionId,status:"APPROVED",student:{role:"STUDENT",status:"ACTIVE",deletedAt:null}},select:{studentId:true}});return memberships.map(x=>x.studentId);}
async function reviewList(db,actor,q){const ctx=await reviewerScope(db,actor),{page,pageSize,skip}=pagination(q);const where={archivedAt:null,institutionId:ctx.institutionId,studentId:{in:await eligibleIds(db,ctx)},status:{in:["PENDING","REVIEWING","REVIEWED"]}};const [rows,total]=await db.$transaction([db.essaySubmission.findMany({where,select:{...summarySelect,studentId:true},orderBy:[{submittedAt:"desc"},{id:"asc"}],skip,take:pageSize}),db.essaySubmission.count({where})]);const names=await db.student.findMany({where:{id:{in:rows.map(r=>r.studentId)}},select:{id:true,name:true}});return {items:rows.map(r=>({...r,studentName:names.find(n=>n.id===r.studentId)?.name||"Aluno"})),total,page,pageSize,criteria};}
async function reviewRead(db,actor,id){const ctx=await reviewerScope(db,actor);const item=await db.essaySubmission.findFirst({where:{id,archivedAt:null,institutionId:ctx.institutionId,studentId:{in:await eligibleIds(db,ctx)},status:{not:"DRAFT"}}});if(!item)throw fail("Redação não encontrada.",404);return {item:publicEssay(item),criteria};}
async function reviewManual(db,actor,id,input){
 const result=normalizedFeedback(input);
 return db.$transaction(async tx=>{
  const ctx=await reviewerScope(tx,actor);
  const changed=await tx.essaySubmission.updateMany({where:{id,archivedAt:null,institutionId:ctx.institutionId,studentId:{in:await eligibleIds(tx,ctx)},status:"PENDING"},data:{...result,status:"REVIEWED",reviewSource:"TEACHER",reviewedBy:ctx.live.member.id,reviewedAt:new Date()}});
  if(!changed.count)throw fail("Redação não encontrada ou já corrigida.",409);
  return {item:publicEssay(await tx.essaySubmission.findUnique({where:{id}}))};
 },{isolationLevel:"Serializable"});
}
module.exports={enqueue,privateText,dayKey,dailyKey,currentDaily,MAX_DAILY_ATTEMPTS,selectTheme,localAI,localAvailable,providerAvailable,providerDisclosure,pilotCloud,provider,list,read,save,correctAI,reviewList,reviewRead,reviewManual,normalizedFeedback,studentScope,aiReady,themes,criteria};
