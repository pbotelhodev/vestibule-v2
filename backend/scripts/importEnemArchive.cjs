const {officialEnemRequiredPlan}=require("../src/services/enemPlanPolicy");
// Import the verified regular ENEM booklets from a local manifest. 
// Usage: node scripts/importEnemArchive.cjs <directory> [--apply]
const fs=require("node:fs/promises");
const path=require("node:path");
const {createHash,randomUUID}=require("node:crypto");
const db=require("../src/db/prisma");
const tri=require("../src/services/enemTri");
const {preparePresentation}=require("../src/services/simulationPresentation");
const {normalizeSimulation}=require("../src/services/StaffSimulationService");
const {defaultStore,decodeImage,validateSimulationMedia}=require("../src/services/LocalMediaService");
const root=path.resolve(process.argv[2]||"storage/enem-import");
const apply=process.argv.includes("--apply");
const final=process.argv.includes("--final");
const refresh=process.argv.includes("--refresh-import");
const uuid=s=>{const x=createHash("sha256").update(s).digest("hex");return x.slice(0,8)+"-"+x.slice(8,12)+"-5"+x.slice(13,16)+"-a"+x.slice(17,20)+"-"+x.slice(20,32);};
function identify(entry){
 const {year,day}=entry;
 if(!tri.isEnemYear(year)||![0,1,2].includes(day)||(year<2009)!==(day===0))throw Error("Invalid edition");
 return {publicId:uuid("vestibule:enem:regular:"+year+":"+day),title:"ENEM "+year+(day?" · "+day+"º dia":""),expected:day===0?63:90};
}
async function build(entry,owner,images){
 const {year,day}=entry,{title,publicId,expected}=identify(entry);
 const groups=[entry.questions.map(q=>q.number),entry.missing,entry.annulled,entry.excluded];
 const numbers=groups.flat(),start=day===2?91:1;
 if(numbers.length!==expected||new Set(numbers).size!==expected||numbers.some(n=>!Number.isInteger(n)||n<start||n>=start+expected))throw Error(title+": inconsistent original question numbers");
 if(!entry.questions.length)throw Error(title+": no verified questions");
 const incomplete=entry.missing.length||entry.excluded.length||entry.referenceIssues?.length;
 const questions=[];
 for(const [i,q] of entry.questions.entries()){
  if(!["A","B","C","D","E"].includes(q.answer)||!new RegExp("^"+year+"-"+day+"-\\d{3}\\.(jpg|webp)$").test(q.image))throw Error(title+": invalid question "+q.number);
  const bytes=await fs.readFile(path.join(root,final?"question-images-final":"question-images",q.image));
  const ext=q.image.endsWith(".jpg")?"jpeg":"webp";
  const dataUrl="data:image/"+ext+";base64,"+bytes.toString("base64");
  decodeImage(dataUrl,"exam");
  let url="/api/media/"+randomUUID();
  if(apply){
   const saved=await defaultStore.write(dataUrl,{kind:"exam",scope:"staff",ownerId:owner,relatedId:publicId});images.push(saved);url=saved.url;
  }
  const alternatives=Array.from("ABCDE",letter=>({letter,text:"Alternativa "+letter,isCorrect:letter===q.answer}));
  const ref=q.ref?tri.normalizeRef(q.ref,alternatives,title+" questão "+q.number):null;
  questions.push({order:i+1,statement:"Questão "+q.number+" do ENEM "+year+". Leia o enunciado e marque a alternativa correspondente.",subject:q.subject,topic:q.topic,imageUrl:url,imageAlt:"Enunciado e alternativas da questão "+q.number+" do ENEM "+year,imageCaption:"Caderno oficial do ENEM "+year+" · questão "+q.number,enemItemRef:ref,alternatives});
 }
 const references=[];
 for(const note of entry.references||[]){if(!new RegExp("^"+year+"-"+day+"-ref-\\d{3}\\.jpg$").test(note.image))throw Error("Invalid reference image");const bytes=await fs.readFile(path.join(root,final?"question-images-final":"question-images",note.image));const dataUrl="data:image/jpeg;base64,"+bytes.toString("base64");decodeImage(dataUrl,"exam");let imageUrl="/api/media/"+randomUUID();if(apply){const saved=await defaultStore.write(dataUrl,{kind:"exam",scope:"staff",ownerId:owner,relatedId:publicId});images.push(saved);imageUrl=saved.url;}const {image,...ref}=note;references.push({...ref,imageUrl});}
 const description=[
  "Aplicação regular do ENEM "+year+(day?", "+day+"º dia, caderno azul":", caderno amarelo")+". Fonte: INEP. Questões objetivas.",
  year>=2010?"Idioma estrangeiro: inglês, quando aplicável.":"",
  entry.annulled.length?"Questões anuladas excluídas: "+entry.annulled.join(", ")+".":"",
  entry.missing.length?"Revisar questões não importadas: "+entry.missing.join(", ")+".":"",
  entry.excluded.length?"Questões reservadas para conferência de conteúdo: "+entry.excluded.join(", ")+".":"",
  entry.referenceIssues?.length?"Referências compartilhadas pendentes de conferência: "+JSON.stringify(entry.referenceIssues)+".":"",
  "Caderno: "+entry.proof
 ].filter(Boolean).join(" ");
 const presentation=preparePresentation({title,description,questions,references,provenance:{source:entry.proof,excluded:entry.excluded,year:entry.year,day:entry.day,institution:"Inep"}});
 const {questions:validated,...data}=normalizeSimulation({title,description:presentation.description,subject:"GERAL",requiredPlan:officialEnemRequiredPlan(year),published:false,timePerQuestionsSecond:180,totalTimeSeconds:day===0?null:year<2017?(day===1?16200:19800):(day===1?19800:18000),enemYear:year,questions:presentation.questions,references:presentation.references});
 tri.validateTriExam(year,validated);
 if(apply)await validateSimulationMedia({questions:validated,references:data.references},null);
 return {publicId,title,data,questions:validated,incomplete:!!incomplete,editorialMetadata:presentation.editorialMetadata};
}
async function run(){
 const admin=await db.staffAccess.findFirst({where:{username:"ppbotelho_",active:true,removedAt:null,OR:[{role:"ADMIN"},{roles:{has:"ADMIN"}}]},select:{studentId:true}});
 if(!admin)throw Error("Active authorized admin not found");
 const entries=JSON.parse(await fs.readFile(path.join(root,process.argv.includes("--ready")?"import-manifest-ready.json":final?"import-manifest-final.json":"import-manifest.json"),"utf8"));
 const seen=new Set();let total=0,count=0,refs=0;
 for(const e of entries){
  const only=process.argv.find(v=>v.startsWith("--only="))?.slice(7);if(only&&only!==e.year+"-"+e.day)continue;
  const {publicId,title}=identify(e);
  if(seen.has(publicId))throw Error("Duplicate edition in manifest");
  seen.add(publicId);
  const existing=await db.simulation.findFirst({where:{ownerInstitutionId:null,OR:[{publicId},{title}]},select:{id:true,publicId:true,requiredPlan:true,published:true,deletedAt:true,reviewStatus:true,updatedAt:true,_count:{select:{questions:true,attempts:true}}}});
  if(existing&&(!refresh||existing.publicId!==publicId||existing.published||existing.deletedAt||existing._count.attempts||existing._count.questions!==e.questions.length)){console.log("EXISTS",title,existing._count.questions);continue;}
  if(existing){const audit=await db.staffAudit.findFirst({where:{targetId:existing.id,targetType:"Simulation",action:"SIMULATION_IMPORT",actorStudentId:admin.studentId},orderBy:{createdAt:"desc"}});if(!audit||existing.updatedAt>audit.createdAt){console.log("PRESERVED",title);continue;}}
  const images=[];
  try{
   const x=await build(e,admin.studentId,images);
   if(apply){
    // All edits are reversible, unpublished, and subject to administrator review.
    await db.$transaction(async tx=>{
     let sim;
     if(existing){const old=await tx.simulation.findUnique({where:{id:existing.id},include:{questions:{orderBy:{order:"asc"}},_count:{select:{attempts:true}}}});if(old.published||old._count.attempts||old.updatedAt.getTime()!==existing.updatedAt.getTime())throw Error("Imported simulation changed; preserved");for(let i=0;i<x.questions.length;i++){const {alternatives,...q}=x.questions[i];await tx.question.update({where:{id:old.questions[i].id},data:q});}sim=await tx.simulation.update({where:{id:old.id},data:{...x.data,reviewStatus:x.incomplete?"DRAFT":"PENDING",submittedAt:x.incomplete?null:new Date(),submittedBy:x.incomplete?null:admin.studentId},select:{id:true}});}else sim=await tx.simulation.create({data:{...x.data,publicId:x.publicId,reviewStatus:x.incomplete?"DRAFT":"PENDING",...(x.incomplete?{}:{submittedAt:new Date(),submittedBy:admin.studentId}),questions:{create:x.questions.map(({alternatives,...q})=>({...q,alternatives:{create:alternatives}}))}},select:{id:true}});
     await tx.staffAudit.create({data:{actorStudentId:admin.studentId,action:"SIMULATION_IMPORT",targetType:"Simulation",targetId:sim.id,details:{year:e.year,day:e.day,source:e.proof,questionCount:x.questions.length,missing:e.missing,excluded:e.excluded,annulled:e.annulled,editorialMetadata:x.editorialMetadata}}});
    },{timeout:90000});
   }
   total+=x.questions.length;refs+=x.questions.filter(q=>q.enemItemRef).length;count++;
   console.log(apply?"REGISTERED":"VALIDATED",title,x.questions.length,"TRI",x.questions.filter(q=>q.enemItemRef).length,x.incomplete?"DRAFT":"PENDING");
  }catch(error){
   if(apply){
    // If the DB write may have succeeded, retain images rather than risking a broken exam.
    const exists=await db.simulation.findUnique({where:{publicId},select:{id:true}}).catch(()=>undefined);
    if(exists===null)for(const media of images)await defaultStore.discard(media).catch(()=>{});
   }
   console.error("FAILED",title,error.message);process.exitCode=1;
  }
 }
 console.log(JSON.stringify({apply,entries:entries.length,registeredOrValidated:count,questions:total,triLinks:refs}));
}
run().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>db.$disconnect());

