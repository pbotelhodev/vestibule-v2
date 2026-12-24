const { randomUUID } = require("node:crypto");
const { isIP } = require("node:net");

const SUBJECTS = new Set(["GERAL","MATEMATICA","PORTUGUES","FISICA","QUIMICA","BIOLOGIA","FILOSOFIA","SOCIOLOGIA","TECNOLOGIA","INGLES","ESPANHOL","HISTORIA","GEOGRAFIA"]);
const PLANS = new Set(["FREE","PRO","PREMIUM"]);
const keys = new Set(["title","description","subject","requiredPlan","published","timePerQuestionsSecond","questions"]);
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
  // Permit local static assets only; no protocol-relative paths, traversal, scripts, data or intranet endpoints.
  if(/^\/(?:assets|images|uploads)\/[A-Za-z0-9/_%.-]+$/.test(raw)&&!raw.includes("..")&&!/%(?:2e|2f|5c)/i.test(raw)) return raw;
  let url;
  try {url=new URL(raw);}catch {throw bad(label+" deve ser uma URL HTTPS segura ou caminho de imagem local válido.");}
  const host=url.hostname.toLowerCase().replace(/\.$/,"");
  if(url.protocol!=="https:"||url.username||url.password||!host.includes(".")||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||isIP(host)||url.port&&url.port!=="443") throw bad(label+" deve ser uma URL HTTPS pública sem credenciais.");
  return url.href;
};
function normalizeQuestions(input) {
  if(!Array.isArray(input)||input.length>180)throw bad("Informe até 180 questões.");
  return input.map((q,i)=>{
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
    return {order:i+1,statement:string(q.statement,label+": enunciado",30000),subject:enumeration(q.subject,SUBJECTS,label+": matéria"),topic:string(q.topic,label+": assunto",200),imageUrl:image(q.imageUrl,label+": imagem"),imageCaption:string(q.imageCaption,label+": legenda",500,true),imageAlt:string(q.imageAlt,label+": descrição da imagem",500,true),statementAfterImage:string(q.statementAfterImage,label+": complemento",30000,true),alternatives};
  });
}
function normalizeSimulation(input,partial=false) {
  object(input,"Simulado");
  if(Object.keys(input).some(k=>!keys.has(k)))throw bad("Campo de simulado não permitido.");
  const data={};
  if(!partial||own(input,"title"))data.title=string(input.title,"Título",200);
  if(!partial||own(input,"description"))data.description=string(input.description,"Descrição",10000,true);
  if(!partial||own(input,"subject"))data.subject=enumeration(input.subject,SUBJECTS,"Matéria");
  if(!partial||own(input,"requiredPlan"))data.requiredPlan=enumeration(input.requiredPlan,PLANS,"Plano");
  if(!partial||own(input,"timePerQuestionsSecond"))data.timePerQuestionsSecond=duration(input.timePerQuestionsSecond);
  if(own(input,"published"))data.published=boolean(input.published,"Publicação");
  else if(!partial)data.published=false;
  if(own(input,"questions"))data.questions=normalizeQuestions(input.questions);
  else if(!partial)data.questions=[];
  if(!Object.keys(data).length)throw bad("Informe ao menos um campo.");
  if(data.published===true&&data.questions?.length===0)throw bad("Não é possível publicar sem questões válidas.");
  return data;
}
const listSelect={id:true,publicId:true,title:true,description:true,subject:true,requiredPlan:true,published:true,timePerQuestionsSecond:true,_count:{select:{questions:true,attempts:true}}};
const detailInclude={_count:{select:{questions:true,attempts:true}},questions:{orderBy:{order:"asc"},include:{alternatives:{orderBy:{letter:"asc"}}}}};
const nested = questions => questions.map(({alternatives,...q})=>({...q,alternatives:{create:alternatives}}));
function positiveInt(value,defaultValue,max,label) {
  if(value===undefined)return defaultValue;
  if(typeof value!=="string"||!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)<1||Number(value)>max)throw bad(label+" inválido.");
  return Number(value);
}
async function listSimulations(db,query={}) {
  const page=positiveInt(query.page,1,100000,"Página");
  const pageSize=positiveInt(query.pageSize,20,100,"Tamanho de página");
  const text=string(query.query,"Pesquisa",200,true);
  const where=text?{OR:["title","description","publicId"].map(field=>({[field]:{contains:text,mode:"insensitive"}}))}:{};
  const [items,total]=await db.$transaction([
    db.simulation.findMany({where,select:listSelect,orderBy:[{updatedAt:"desc"},{id:"asc"}],skip:(page-1)*pageSize,take:pageSize}),
    db.simulation.count({where}),
  ]);
  return {items,total,page,pageSize};
}
async function getSimulation(db,id) {
  const simulation=await db.simulation.findUnique({where:{id},include:detailInclude});
  if(!simulation)throw bad("Simulado não encontrado.",404);
  return {simulation};
}
async function createSimulation(db,input,actorStudentId) {
  const {questions,...data}=normalizeSimulation(input);
  return db.$transaction(async tx=>{
    const simulation=await tx.simulation.create({data:{...data,publicId:randomUUID(),questions:{create:nested(questions)}},include:detailInclude});
    await tx.staffAudit.create({data:{actorStudentId,action:"SIMULATION_CREATE",targetType:"Simulation",targetId:simulation.id,details:{published:data.published,questionCount:questions.length}}});
    return {simulation};
  });
}
async function updateSimulation(db,id,input,actorStudentId) {
  const {questions,...data}=normalizeSimulation(input,true);
  try {
    return await db.$transaction(async tx=>{
      // PostgreSQL row lock serializes staff edits and conflicts with FK inserts for new attempts.
      await tx.$queryRaw`SELECT "id" FROM "Simulation" WHERE "id" = ${id} FOR UPDATE`;
      const {simulation:previous}=await getSimulation(tx,id);
      const substantiveKeys=["subject","requiredPlan","timePerQuestionsSecond","questions"];
      if(previous._count.attempts>0&&substantiveKeys.some(key=>own(input,key)))throw bad("O simulado já possui tentativas. Edite somente título, descrição ou publicação.",409);
      const willPublish=data.published===true || (questions!==undefined&&data.published!==false&&previous.published);
      if(willPublish){
        const validated=questions??normalizeQuestions(previous.questions);
        if(!validated.length)throw bad("Não é possível publicar sem questões válidas.");
      }
      if(questions!==undefined){
        await tx.alternative.deleteMany({where:{question:{simulationId:id}}});
        await tx.question.deleteMany({where:{simulationId:id}});
      }
      const simulation=await tx.simulation.update({where:{id},data:{...data,...(questions!==undefined?{questions:{create:nested(questions)}}:{})},include:detailInclude});
      await tx.staffAudit.create({data:{actorStudentId,action:"SIMULATION_UPDATE",targetType:"Simulation",targetId:id,details:{fields:Object.keys(input),published:simulation.published,questionCount:simulation._count.questions}}});
      return {simulation};
    },{isolationLevel:"Serializable"});
  }catch(err){
    if(["P2034","P2003"].includes(err.code))throw bad("O simulado recebeu uma alteração ou tentativa simultânea. Atualize a página e tente novamente.",409);
    throw err;
  }
}
module.exports={normalizeSimulation,normalizeQuestions,listSimulations,getSimulation,createSimulation,updateSimulation};
