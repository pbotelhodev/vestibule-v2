const test=require("node:test"),assert=require("node:assert/strict");
const prismaPath=require.resolve("../src/db/prisma");
const {createAttempt}=require("../src/services/AttemptService");
const questions=[4,5].map((n,i)=>({id:"q"+i,order:i+1,subject:"MATEMATICA",topic:"Test",alternatives:Array.from({length:n},(_,j)=>({id:"q"+i+"-"+j,letter:String.fromCharCode(65+j),text:String(j),isCorrect:j===n-1}))}));
const simulation={id:"exam",publicId:"public",published:true,reviewStatus:"APPROVED",requiredPlan:"FREE",ownerInstitutionId:null,updatedAt:new Date(),questions};
test("attempt submission and correction use only actual options on mixed A-D/A-E exams",async()=>{
 const student={id:"student",status:"ACTIVE",role:"STUDENT",planActive:"FREE",studentType:"PERSONAL"};
 let saved=null;
 const db={student:{findUnique:async()=>student},simulation:{findUnique:async()=>simulation},asaasPayment:{count:async()=>0},attempt:{count:async()=>0,findFirst:async()=>saved,create:async({data})=>{saved={...data,id:"attempt",simulation,answers:data.answers.create};return saved}},$queryRaw:async()=>{},$transaction:async(fn)=>fn(db)};
 const payload={startedAt:new Date(Date.now()-1000),finishedAt:new Date(),finishReason:"MANUAL",answers:{q0:"q0-3",q1:"q1-4"}};
 await assert.rejects(()=>createAttempt("public",{...payload,answers:{...payload.answers,q0:"q0-4"}},student,db,{personalOnly:true}),{statusCode:400});
 assert.equal(saved,null);
 await createAttempt("public",payload,student,db,{personalOnly:true});
 assert.deepEqual(saved.answers.map(a=>a.alternativeId),["q0-3","q1-4"]);
 // Load actual result service with isolated fake Prisma dependency.
 const servicePath=require.resolve("../src/services/AttemptService"),oldPrisma=require.cache[prismaPath].exports,oldService=require.cache[servicePath];
 require.cache[prismaPath].exports=db;delete require.cache[servicePath];
 try{
  const result=await require(servicePath).getAttemptResult("public","attempt",student,{personalOnly:true});
  assert.deepEqual(result.correction.map(q=>[q.status,q.correctAnswer.letter]),[["correct","D"],["correct","E"]]);
  assert.equal(result.tri,null);
 }finally{require.cache[prismaPath].exports=oldPrisma;require.cache[servicePath]=oldService;}
});
test("300-item personal exam is loaded, submitted and corrected once, at its fixed official duration",async()=>{
 const {findSimulationExam}=require("../src/services/SimulationService");
 const {normalizeQuestions}=require("../src/services/StaffSimulationService");
 const original=normalizeQuestions(Array.from({length:300},(_,i)=>({
  statement:"Fixture item "+(i+1),subject:"GERAL",topic:"History",
  alternatives:[{text:"Certo",isCorrect:i%2===0},{text:"Errado",isCorrect:i%2!==0}]
 })));
 const rows=original.map((q,i)=>({...q,id:"long-q"+i,alternatives:q.alternatives.map((a,j)=>({...a,id:"long-q"+i+"-a"+j}))}));
 const exam={id:"long-exam",publicId:"long-public",title:"Exam 300",subject:"GERAL",published:true,reviewStatus:"APPROVED",requiredPlan:"FREE",ownerInstitutionId:null,updatedAt:new Date(),timePerQuestionsSecond:60,totalTimeSeconds:18000,questions:rows,references:Array.from({length:60},(_,i)=>({from:i*5+1,to:i*5+5,text:"Reference "+(i+1),imageUrl:"/api/media/exam/group"+i+".png"}))};
 const student={id:"long-student",status:"ACTIVE",role:"STUDENT",planActive:"FREE",studentType:"PERSONAL"};
 let saved=null,creates=0;
 const db={student:{findUnique:async()=>student},simulation:{findFirst:async()=>exam,findUnique:async({select})=>{
  if(select?.questions){assert.deepEqual(select.questions.orderBy,{order:"asc"});assert.equal(select.questions.take,undefined);assert.equal(select.questions.select.alternatives.select.isCorrect,undefined);return {...exam,questions:rows.map(q=>({...q,alternatives:q.alternatives.map(({isCorrect,...a})=>a)}))};}
  return exam;
 }},asaasPayment:{count:async()=>0},attempt:{count:async()=>saved?1:0,findFirst:async()=>saved,create:async({data})=>{creates++;saved={...data,id:"long-attempt",simulation:exam,answers:data.answers.create};return saved}},$queryRaw:async()=>{},$transaction:async fn=>fn(db)};
 const loaded=await findSimulationExam("long-public",student,db,{personalOnly:true});
 assert.equal(loaded.questions.length,300);assert.equal(loaded.questions[299].order,300);assert.equal(loaded.questions[299].alternatives[1].isCorrect,undefined);assert.equal(loaded.totalTimeSeconds,18000);assert.equal(loaded.references.length,60);assert.equal(loaded.references[59].to,300);
 const answers=Object.fromEntries(rows.map((q,i)=>[q.id,q.alternatives[i%2].id]));
 delete answers[rows[299].id]; // unanswered item retained in attempt and denominator
 const payload={startedAt:new Date(Date.now()-18000000),finishedAt:new Date(),finishReason:"TIMEOUT",answers};
 // Even the last item is validated; invalid alternative cannot consume a credit.
 await assert.rejects(()=>createAttempt("long-public",{...payload,answers:{...answers,[rows[299].id]:"foreign"}},student,db,{personalOnly:true}),{statusCode:400});
 assert.equal(creates,0);
 assert.ok(Buffer.byteLength(JSON.stringify(payload))<100*1024);
 const completed=await createAttempt("long-public",payload,student,db,{personalOnly:true});
 assert.equal(creates,1);assert.equal(saved.answers.length,300);assert.equal(saved.answers[299].alternativeId,null);assert.equal(completed.consumesPersonalCredit,true);
 const servicePath=require.resolve("../src/services/AttemptService"),oldPrisma=require.cache[prismaPath].exports,oldService=require.cache[servicePath];
 require.cache[prismaPath].exports=db;delete require.cache[servicePath];
 try{
  const result=await require(servicePath).getAttemptResult("long-public","long-attempt",student,{personalOnly:true});
  assert.equal(result.correction.length,300);assert.equal(result.correction.filter(q=>q.status==="correct").length,299);assert.notEqual(result.correction[299].status,"correct");assert.equal(result.tri,null);
 }finally{require.cache[prismaPath].exports=oldPrisma;require.cache[servicePath]=oldService;}
});
