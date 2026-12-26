const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/EssayService");
const profile={id:"p",role:"STUDENT",status:"ACTIVE",accountScope:"PERSONAL",planActive:"PREMIUM",planExpiresAt:new Date("2200-01-01")};
function fake(student=profile){
 let item=null;const tx={
 student:{findUnique:async()=>student},
 essaySubmission:{
 findUnique:async({where})=>item&&((where.id===item.id)||(where.studentId_clientKey?.clientKey===item.clientKey))?item:null,
 findFirst:async({where})=>item&&where.id===item.id&&item.studentId===where.studentId&&item.institutionId===where.institutionId?item:null,
 create:async({data})=>(item={id:"row",...data}),
 updateMany:async({where,data})=>{if(!item||item.id!==where.id||item.status!==where.status)return {count:0};item={...item,...data};return {count:1}},
 }};
 return {...tx,$transaction:async fn=>fn(tx)};
}
const input={clientKey:"key",themeId:svc.themes[0].id,body:"Texto original de teste.",submit:false};
test("personal scope requires premium and rejects institutional account or tenant",async()=>{
 assert.deepEqual(await svc.studentScope(fake(),profile,null,false),{studentId:"p",institutionId:null});
 for(const plan of ["FREE","PRO"])await assert.rejects(()=>svc.studentScope(fake({...profile,planActive:plan}),profile,null,false),{status:403});
 await assert.rejects(()=>svc.studentScope(fake({...profile,accountScope:"SCHOOL:a"}),profile,null,false),{status:403});
 await assert.rejects(()=>svc.studentScope(fake(),profile,"school",false),{status:403});
});
test("draft saved, submission immutable and retry idempotent without fabricated score",async()=>{
 const db=fake();let r=await svc.save(db,profile,null,false,input);assert.equal(r.item.status,"DRAFT");
 r=await svc.save(db,profile,null,false,{...input,submit:true});assert.equal(r.item.status,"PENDING");
 assert.equal(r.item.score,undefined);
 assert.equal((await svc.save(db,profile,null,false,{...input,submit:true})).item.id,"row");
 await assert.rejects(()=>svc.save(db,profile,null,false,{...input,body:"Other",submit:true}),{status:409});
});
test("rubric accepts five competencies and sums only validated scores",()=>{
 const input={summary:"Parecer",competencies:[0,40,80,160,200].map(score=>({score,comment:"comentario"}))};
 assert.equal(svc.normalizedFeedback(input).score,480);
 assert.throws(()=>svc.normalizedFeedback({...input,competencies:[{score:900,comment:"bad"}]}),{status:400});
 assert.throws(()=>svc.normalizedFeedback({...input,competencies:input.competencies.map(x=>({...x,score:1}))}),{status:400});
});
test("AI disabled or consent absent refuses to call provider",async()=>{
 let called=0;const db=fake();await svc.save(db,profile,null,false,{...input,submit:true});
 await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{},()=>called++),{status:400});
 const old=process.env.ESSAY_AI_ENABLED;process.env.ESSAY_AI_ENABLED="false";
 try{await assert.rejects(()=>svc.correctAI(db,profile,null,false,"row",{consent:true},()=>called++),{status:503});}finally{if(old==null)delete process.env.ESSAY_AI_ENABLED;else process.env.ESSAY_AI_ENABLED=old;}
 assert.equal(called,0);
});

test("school scope requires approved membership, active essay module and correct tenant",async()=>{
 const school={id:"school-a",name:"School",role:"INSTITUTION",institutionCode:"school-a",status:"ACTIVE",deletedAt:null};
 const student={...profile,studentType:"INSTITUTIONAL",institutionCode:"school-a",accountScope:"SCHOOL:school-a"};
 const db={student:{findUnique:async()=>student,findMany:async()=>[school]},institutionMembershipRequest:{findFirst:async()=>({id:"approved"})},institutionProfile:{findUnique:async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["redacao"]})}};
 assert.deepEqual(await svc.studentScope(db,student,"school-a",true),{studentId:"p",institutionId:"school-a"});
 let called=0;
 await assert.rejects(()=>svc.correctAI(db,student,"school-a",true,"row",{consent:true},()=>called++),{status:403});
 assert.equal(called,0);
 db.institutionProfile.findUnique=async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["redacao_ia"]});
 assert.deepEqual(await svc.studentScope(db,student,"school-a",true,true),{studentId:"p",institutionId:"school-a"});
 await assert.rejects(()=>svc.studentScope(db,student,"school-b",true),{status:403});
 db.institutionProfile.findUnique=async()=>({planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:[]});
 await assert.rejects(()=>svc.studentScope(db,student,"school-a",true),{status:403});
});
