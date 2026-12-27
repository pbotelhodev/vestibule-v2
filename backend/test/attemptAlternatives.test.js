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