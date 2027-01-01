const { randomUUID } = require("node:crypto");
const { isIP } = require("node:net");
const { hasStaffRole } = require("./staffRoles");
const {normalizeReferences}=require("./simulationReferences");
const {assertPrivateReviewCanPublish}=require("./privateReviewPolicy");
const {PERSONAL_MAX_QUESTIONS}=require("./simulationLimits");
const tri=require("./enemTri");
const {formatQuestionText}=require("./formatQuestionText");
const {isMediaReference,validateSimulationMedia}=require("./LocalMediaService");

const SUBJECTS = new Set(["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"]);
const PLANS = new Set(["FREE","PRO","PREMIUM"]);
const keys = new Set(["title","description","subject","requiredPlan","published","timePerQuestionsSecond","totalTimeSeconds","questions","references","enemYear"]);
const own = (v,k) => Object.hasOwn(v,k);
const bad = (message, status=400) => Object.assign(new Error(message), {statusCode:status});
const object = (value,label) => {if (!value || typeof value!=="object" || Array.isArray(value)) throw bad(label+" inválido.");};
const string = (value,label,max,optional=false) => {
  if (optional && (value===null || value===undefined || value==="")) return null;
  if (typeof value!=="string" || value.trim().length>max || (!optional && !value.trim()) || /[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value)) throw bad(label+" inválido.");
  return value.trim() || null;
};
const boolean = (value,label) => {if(typeof value!=="boolean")throw bad(label+" deve ser verdadeiro ou falso.");return value;};
const enumeration = (value,values,label) => {
  const normalized=typeof value==="string" ? value.trim().toUpperCase() : "";
  if(!values.has(normalized))throw bad(label+" inválido.");return normalized;
};
const duration = value => {
  if(!Number.isInteger(value)||value<1||value>3600)throw bad("Tempo por questão deve ser inteiro entre 1 e 3600 segundos.");
  return value;
};
const image = (value,label) => {
  const raw=string(value,label,2048,true);
  if(!raw)return null;
  if(isMediaReference(raw))return raw.toLowerCase();
  // Permit local static assets only; no protocol-relative paths, traversal, scripts, data or intranet endpoints.
  if(/^\/(?:assets|images|uploads)\/[A-Za-z0-9/_%.-]+$/.test(raw)&&!raw.includes("..")&&!/%(?:2e|2f|5c)/i.test(raw)) return raw;
  let url;
  try {url=new URL(raw);}catch {throw bad(label+" deve ser uma URL HTTPS segura ou caminho de imagem local válido.");}
  const host=url.hostname.toLowerCase().replace(/\.$/,"");
  if(url.protocol!=="https:"||url.username||url.password||!host.includes(".")||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||isIP(host)||url.port&&url.port!=="443") throw bad(label+" deve ser uma URL HTTPS pública sem credenciais.");
  return url.href;
};
function normalizeQuestions(input,maxQuestions=PERSONAL_MAX_QUESTIONS) {
  if(!Array.isArray(input)||input.length>maxQuestions)throw bad("Informe até "+maxQuestions+" questões.");
  const questions=input.map((q,i)=>{
    const label="Questão "+(i+1);
    object(q,label);
    if(own(q,"order")&&q.order!==i+1)throw bad(label+": ordem inválida.");
    if(!Array.isArray(q.alternatives)||q.alternatives.length<2||q.alternatives.length>8)throw bad(label+": informe de 2 a 8 alternativas.");
    const alternatives=q.alternatives.map((a,j)=>{
      object(a,label+": alternativa");
      const letter=String.fromCharCode(65+j);
      if(own(a,"letter")&&a.letter!==letter)throw bad(label+": letra de alternativa inválida.");
      const imageUrl=image(a.imageUrl,label+": imagem de alternativa");
      return {letter,text:string(a.text,label+": texto de alternativa",10000,Boolean(imageUrl))||"",imageUrl,imageCaption:string(a.imageCaption,label+": legenda de alternativa",500,true),isCorrect:boolean(a.isCorrect,label+": alternativa correta")};
    });
    if(alternatives.filter(a=>a.isCorrect).length!==1)throw bad(label+": marque exatamente uma alternativa correta.");
    return {order:i+1,...(q.enemItemRef?{enemItemRef:tri.normalizeRef(q.enemItemRef,alternatives,label)}:{}),statement:formatQuestionText(string(q.statement,label+": enunciado",30000)),subject:enumeration(q.subject,SUBJECTS,label+": matéria"),topic:string(q.topic,label+": assunto",200),imageUrl:image(q.imageUrl,label+": imagem"),imageCaption:string(q.imageCaption,label+": legenda",500,true),imageAlt:string(q.imageAlt,label+": descrição da imagem",500,true),statementAfterImage:formatQuestionText(string(q.statementAfterImage,label+": complemento",30000,true)),alternatives};
  });
  if(questions.some(q=>q.enemItemRef)&&questions.some(q=>q.alternatives.length!==5))throw bad("A TRI exige uma prova ENEM com cinco alternativas em todas as questões.");
  return questions;
}
function normalizeSimulation(input,partial=false,maxQuestions=PERSONAL_MAX_QUESTIONS) {
  object(input,"Simulado");
  if(Object.keys(input).some(k=>!keys.has(k)))throw bad("Campo de simulado não permitido.");
  const data={};
  if(!partial||own(input,"title"))data.title=string(input.title,"Título",200);
  if(!partial||own(input,"description"))data.description=string(input.description,"Descrição",10000,true);
  if(!partial||own(input,"subject"))data.subject=enumeration(input.subject,SUBJECTS,"Matéria");
  if(!partial||own(input,"requiredPlan"))data.requiredPlan=enumeration(input.requiredPlan,PLANS,"Plano");
  if(!partial||own(input,"timePerQuestionsSecond"))data.timePerQuestionsSecond=duration(input.timePerQuestionsSecond);
  if(own(input,"totalTimeSeconds")){
    const total=input.totalTimeSeconds;
    if(total!==null&&(!Number.isInteger(total)||total<60||total>86400||total%60!==0))throw bad("Tempo total deve ser de 1 a 1440 minutos inteiros.");
    data.totalTimeSeconds=total;
  }
  if(own(input,"enemYear")){if(input.enemYear!==null&&!tri.isEnemYear(input.enemYear))throw bad("Edição ENEM indisponível.");data.enemYear=input.enemYear;}
  if(own(input,"published"))data.published=boolean(input.published,"Publicação");
  else if(!partial)data.published=false;
  if(own(input,"questions"))data.questions=normalizeQuestions(input.questions,maxQuestions);
  else if(!partial)data.questions=[];
  if(own(input,"references"))data.references=normalizeReferences(input.references,data.questions?.length,image,maxQuestions);
  else if(!partial)data.references=[];
  if(!Object.keys(data).length)throw bad("Informe ao menos um campo.");
  if(!partial&&data.questions)tri.validateTriExam(data.enemYear??null,data.questions,data.requiredPlan);
  if(data.published===true&&data.questions?.length===0)throw bad("Não é possível publicar sem questões válidas.");
  return data;
}
const REVIEW_STATUSES = new Set(["DRAFT","PENDING","APPROVED","REJECTED"]);
const reviewFields={reviewStatus:true,submittedAt:true,submittedBy:true,reviewedAt:true,reviewedBy:true,rejectionReason:true};
const listSelect={id:true,publicId:true,title:true,description:true,subject:true,requiredPlan:true,published:true,deletedAt:true,timePerQuestionsSecond:true,totalTimeSeconds:true,...reviewFields,_count:{select:{questions:true,attempts:true,institutions:true}}};
const detailInclude={_count:{select:{questions:true,attempts:true,institutions:true}},questions:{orderBy:{order:"asc"},include:{alternatives:{orderBy:{letter:"asc"}}}}};
const nested = questions => questions.map(({alternatives,...q})=>({...q,alternatives:{create:alternatives}}));
const guard = (staff,adminOnly=false) => {
  if(staff?.active!==true||staff.removedAt||typeof staff.studentId!=="string"||!staff.studentId||!hasStaffRole(staff,...(adminOnly?["ADMIN"]:["ADMIN","CONTENT"])))throw bad("Você não tem permissão para esta operação.",403);
  return staff.studentId;
};
const isAdmin=staff=>hasStaffRole(staff,"ADMIN");
const statusOf=simulation=>{
  if(!REVIEW_STATUSES.has(simulation.reviewStatus)||simulation.published&&simulation.reviewStatus!=="APPROVED")throw bad("O estado de revisão do simulado é inválido.",409);
  return simulation.reviewStatus;
};
const reviewDraft=()=>({reviewStatus:"DRAFT",published:false,submittedAt:null,submittedBy:null,reviewedAt:null,reviewedBy:null,rejectionReason:null});
const audit=(tx,actorStudentId,action,targetId,details)=>tx.staffAudit.create({data:{actorStudentId,action,targetType:"Simulation",targetId,details}});
function positiveInt(value,defaultValue,max,label) {
  if(value===undefined)return defaultValue;
  if(typeof value!=="string"||!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)<1||Number(value)>max)throw bad(label+" inválido.");
  return Number(value);
}
async function listSimulations(db,query={},staff) {
  object(query,"Filtros");
  const page=positiveInt(query.page,1,100000,"Página");
  const pageSize=positiveInt(query.pageSize,20,100,"Tamanho de página");
  const text=string(query.query,"Pesquisa",200,true);
  const trash=query.reviewStatus==="TRASH";
  if(trash)guard(staff,true);
  const baseWhere={ownerInstitutionId:null,deletedAt:trash?{not:null}:null,...(text?{OR:["title","description","publicId"].map(field=>({[field]:{contains:text,mode:"insensitive"}}))}:{})};
  const reviewStatus=trash||query.reviewStatus===undefined||query.reviewStatus===""?null:enumeration(query.reviewStatus,REVIEW_STATUSES,"Estado de revisão");
  const where={...baseWhere,...(reviewStatus?{reviewStatus}:{})};
  const [items,total,grouped]=await db.$transaction([
    db.simulation.findMany({where,select:listSelect,orderBy:[{updatedAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),
    db.simulation.count({where}),
    db.simulation.groupBy({by:["reviewStatus"],where:baseWhere,_count:{_all:true}})
  ]);
  // Counts respect the text search but not the selected reviewStatus tab.
  const stats=Object.fromEntries([...REVIEW_STATUSES].map(status=>[status,0]));
  for(const group of grouped)if(REVIEW_STATUSES.has(group.reviewStatus))stats[group.reviewStatus]=group._count._all;
  return {items,total,page,pageSize,stats};
}
async function getSimulation(db,id) {
  const simulation=await db.simulation.findUnique({where:{id,ownerInstitutionId:null},include:detailInclude});
  if(!simulation||simulation.ownerInstitutionId||simulation.deletedAt)throw bad("Simulado não encontrado.",404);
  return {simulation};
}
function validateComplete(questions,action,maxQuestions=PERSONAL_MAX_QUESTIONS) {
  const validated=normalizeQuestions(questions,maxQuestions);
  if(!validated.length)throw bad("Não é possível "+action+" sem questões válidas.");
  return validated;
}
async function createSimulation(db,input,staff) {
  const actorStudentId=guard(staff);
  if(input?.published===true&&!isAdmin(staff))throw bad("O colaborador precisa enviar o simulado para aprovação.",403);
  const {questions,...data}=normalizeSimulation(input);
  tri.validateTriExam(data.enemYear??null,questions,data.requiredPlan);
  await validateSimulationMedia({questions,references:data.references},null);
  const approval=data.published===true;
  const review=approval?{...reviewDraft(),reviewStatus:"APPROVED",published:true,reviewedAt:new Date(),reviewedBy:actorStudentId}:reviewDraft();
  return db.$transaction(async tx=>{
    const simulation=await tx.simulation.create({data:{...data,...review,publicId:randomUUID(),questions:{create:nested(questions)}},include:detailInclude});
    await audit(tx,actorStudentId,"SIMULATION_CREATE",simulation.id,{published:simulation.published,reviewStatus:simulation.reviewStatus,questionCount:questions.length});
    if(approval)await audit(tx,actorStudentId,"SIMULATION_APPROVE",simulation.id,{previousReviewStatus:"DRAFT",reviewStatus:"APPROVED",directPublication:true});
    return {simulation};
  });
}
async function withLockedSimulation(db,id,work,allowTrash=false) {
  try{
    return await db.$transaction(async tx=>{
      // Review, staff edits and publication serialize on the same PostgreSQL row.
      // This also conflicts with FK inserts of a new attempt.
      await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id" = ${id} AND "ownerInstitutionId" IS NULL FOR UPDATE`;
      const previous=await tx.simulation.findUnique({where:{id,ownerInstitutionId:null},include:detailInclude});
      if(!previous||previous.ownerInstitutionId||(!allowTrash&&previous.deletedAt))throw bad("Simulado não encontrado.",404);
      return work(tx,previous,statusOf(previous));
    },{isolationLevel:"Serializable"});
  }catch(err){
    if(["P2034","P2003"].includes(err.code))throw bad("O simulado recebeu uma alteração ou tentativa simultânea. Atualize a página e tente novamente.",409);
    throw err;
  }
}
async function updateSimulation(db,id,input,staff) {
  const actorStudentId=guard(staff),admin=isAdmin(staff);
  if(input?.published===true&&!admin)throw bad("Somente o administrador pode aprovar e publicar um simulado.",403);
  const {questions,...data}=normalizeSimulation(input,true);
  return withLockedSimulation(db,id,async(tx,previous,previousStatus)=>{
    if(await require("./ContentRevisionService").getHead(tx,id))throw bad("Este caderno possui revisão imutável. Use o fluxo de revisão versionada.",409);
    if(!admin&&(!["DRAFT","REJECTED"].includes(previousStatus)||previous.published))throw bad("Um simulado em análise ou já aprovado não pode ser alterado pelo colaborador.",403);
    if(previousStatus==="PENDING")throw bad("Este simulado está em análise. Aprove ou rejeite antes de alterar.",409);
    const substantiveKeys=["subject","requiredPlan","timePerQuestionsSecond","totalTimeSeconds","questions","references","enemYear"];
    const substantive=substantiveKeys.some(key=>own(input,key));
    if(previous._count.attempts>0&&substantive)throw bad("O simulado já possui tentativas. Edite somente título, descrição ou publicação.",409);
    if(previous.published&&substantive&&data.published===undefined)throw bad("Confirme a publicação das alterações ou despublique o simulado antes de editar o conteúdo.",409);

    tri.validateTriExam(own(data,"enemYear")?data.enemYear:previous.enemYear,questions??previous.questions,data.requiredPlan??previous.requiredPlan);
    if(questions!==undefined||own(data,"references")){
      const notes=normalizeReferences(data.references??previous.references??[],(questions??previous.questions).length,image);
      if(own(data,"references"))data.references=notes;
    }
    const directApproval=data.published===true;
    if(directApproval)await assertPrivateReviewCanPublish(tx,id);
    if(questions!==undefined||own(data,"references")||directApproval)await validateSimulationMedia({questions:questions??previous.questions,references:data.references??previous.references},null);
    const unpublish=data.published===false&&(previous.published||previousStatus==="APPROVED");
    if(directApproval)validateComplete(questions??previous.questions,"publicar");
    else if(previous.published&&data.published!==false&&questions!==undefined)validateComplete(questions,"publicar");
    const review=directApproval?{reviewStatus:"APPROVED",published:true,reviewedAt:new Date(),reviewedBy:actorStudentId,rejectionReason:null,...(previousStatus!=="APPROVED"?{submittedAt:null,submittedBy:null}:{})}:
      unpublish||previousStatus==="REJECTED"?reviewDraft():{};

    if(questions!==undefined){
      await tx.alternative.deleteMany({where:{question:{simulationId:id}}});
      await tx.question.deleteMany({where:{simulationId:id}});
    }
    const simulation=await tx.simulation.update({where:{id},data:{...data,...review,...(questions!==undefined?{questions:{create:nested(questions)}}:{})},include:detailInclude});
    await audit(tx,actorStudentId,"SIMULATION_UPDATE",id,{fields:Object.keys(input),published:simulation.published,previousReviewStatus:previousStatus,reviewStatus:simulation.reviewStatus,questionCount:simulation._count.questions});
    if(directApproval)await audit(tx,actorStudentId,"SIMULATION_APPROVE",id,{previousReviewStatus:previousStatus,reviewStatus:"APPROVED",directPublication:true});
    if(unpublish)await audit(tx,actorStudentId,"SIMULATION_UNPUBLISH",id,{previousReviewStatus:previousStatus,reviewStatus:"DRAFT"});
    return {simulation};
  });
}
async function submitSimulation(db,id,staff) {
  const actorStudentId=guard(staff);
  return withLockedSimulation(db,id,async(tx,previous,previousStatus)=>{
    if(!["DRAFT","REJECTED"].includes(previousStatus)||previous.published)throw bad("Apenas rascunhos ou simulados devolvidos podem ser enviados para aprovação.",409);
    validateComplete(previous.questions,"enviar para aprovação");
    tri.validateTriExam(previous.enemYear,previous.questions,previous.requiredPlan);
    normalizeReferences(previous.references??[],previous.questions.length,image);
    await validateSimulationMedia(previous,null);
    const simulation=await tx.simulation.update({where:{id},data:{reviewStatus:"PENDING",published:false,submittedAt:new Date(),submittedBy:actorStudentId,reviewedAt:null,reviewedBy:null,rejectionReason:null},include:detailInclude});
    await audit(tx,actorStudentId,"SIMULATION_SUBMIT",id,{previousReviewStatus:previousStatus,reviewStatus:"PENDING",questionCount:simulation._count.questions});
    return {simulation};
  });
}
async function approveSimulation(db,id,staff) {
  const actorStudentId=guard(staff,true);
  return withLockedSimulation(db,id,async(tx,previous,previousStatus)=>{
    if(previousStatus!=="PENDING"||previous.published)throw bad("Apenas simulados aguardando análise podem ser aprovados.",409);
    await assertPrivateReviewCanPublish(tx,id);
    validateComplete(previous.questions,"aprovar");
    tri.validateTriExam(previous.enemYear,previous.questions,previous.requiredPlan);
    normalizeReferences(previous.references??[],previous.questions.length,image);
    await validateSimulationMedia(previous,null);
    const simulation=await tx.simulation.update({where:{id},data:{reviewStatus:"APPROVED",published:true,reviewedAt:new Date(),reviewedBy:actorStudentId,rejectionReason:null},include:detailInclude});
    await audit(tx,actorStudentId,"SIMULATION_APPROVE",id,{previousReviewStatus:previousStatus,reviewStatus:"APPROVED",submittedBy:previous.submittedBy,questionCount:simulation._count.questions,directPublication:false});
    return {simulation};
  });
}
async function rejectSimulation(db,id,input,staff) {
  const actorStudentId=guard(staff,true);
  object(input,"Revisão");
  if(Object.keys(input).some(key=>key!=="reason"))throw bad("Campo de revisão não permitido.");
  const reason=string(input.reason,"Motivo da devolução",500);
  return withLockedSimulation(db,id,async(tx,previous,previousStatus)=>{
    if(previousStatus!=="PENDING"||previous.published)throw bad("Apenas simulados aguardando análise podem ser devolvidos.",409);
    const simulation=await tx.simulation.update({where:{id},data:{reviewStatus:"REJECTED",published:false,reviewedAt:new Date(),reviewedBy:actorStudentId,rejectionReason:reason},include:detailInclude});
    await audit(tx,actorStudentId,"SIMULATION_REJECT",id,{previousReviewStatus:previousStatus,reviewStatus:"REJECTED",submittedBy:previous.submittedBy,reason});
    return {simulation};
  });
}
async function archiveSimulation(db,id,staff) {
  const actor=guard(staff,true);
  return withLockedSimulation(db,id,async(tx,previous)=>{
    if(previous.deletedAt)throw bad("Simulado já está na lixeira.",409);
    const simulation=await tx.simulation.update({where:{id},data:{deletedAt:new Date(),published:false},include:detailInclude});
    await audit(tx,actor,"SIMULATION_ARCHIVE",id,{title:previous.title,published:previous.published,reviewStatus:previous.reviewStatus});
    return {simulation};
  },true);
}
async function restoreSimulation(db,id,staff) {
  const actor=guard(staff,true);
  return withLockedSimulation(db,id,async(tx,previous)=>{
    if(!previous.deletedAt)throw bad("Simulado não está na lixeira.",409);
    const simulation=await tx.simulation.update({where:{id},data:{deletedAt:null,...reviewDraft()},include:detailInclude});
    await audit(tx,actor,"SIMULATION_RESTORE",id,{title:previous.title,reviewStatus:"DRAFT"});
    return {simulation};
  },true);
}
async function purgeSimulation(db,id,staff) {
  const actor=guard(staff,true);
  return withLockedSimulation(db,id,async(tx,previous)=>{
    if(!previous.deletedAt)throw bad("Envie o simulado à lixeira primeiro.",409);
    if(previous._count.attempts||previous._count.institutions)throw bad("Este simulado possui tentativas ou vínculos institucionais. Mantenha-o na lixeira para preservar o histórico.",409);
    await tx.alternative.deleteMany({where:{question:{simulationId:id}}});
    await tx.question.deleteMany({where:{simulationId:id}});
    await tx.simulation.delete({where:{id}});
    await audit(tx,actor,"SIMULATION_PURGE",id,{title:previous.title,questionCount:previous._count.questions});
    return {deleted:true,id};
  },true);
}
const normalizeSimulationReferences=(notes,questionCount,maxQuestions=PERSONAL_MAX_QUESTIONS)=>normalizeReferences(notes,questionCount,image,maxQuestions);
module.exports={archiveSimulation,restoreSimulation,purgeSimulation,normalizeSimulation,normalizeQuestions,normalizeSimulationReferences,validateComplete,listSimulations,getSimulation,createSimulation,updateSimulation,submitSimulation,approveSimulation,rejectSimulation};
