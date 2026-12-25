const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionAnswerKeyCorrectionService");
const school={id:"school-a",name:"QA",email:"qa@example.invalid",institutionCode:"school-a",status:"ACTIVE",role:"INSTITUTION",deletedAt:null};
const profile={institutionId:school.id,planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["simulados","simulados_proprios"]};
const member=(id,role)=>({id,institutionId:school.id,name:id,email:id+"@example.invalid",passwordHash:"hash",role,subjects:["MATEMATICA"],active:true});
const teacher=member("teacher","TEACHER"),manager=member("manager","MANAGER"),other=member("other","TEACHER");
const actor=m=>({institution:school,contract:profile,member:m});
function fake(){
 const q={id:"q",order:1,subject:"MATEMATICA",statement:"Enunciado com eror",statementAfterImage:null,alternatives:[{id:"a",letter:"A",text:"Primeirra",isCorrect:true},{id:"b",letter:"B",text:"Segunda",isCorrect:false}]};
 const sim={id:"exam",title:"Math",questions:[q],ownerInstitutionId:school.id,createdByInstitutionMemberId:teacher.id,subject:"MATEMATICA",published:true,reviewStatus:"APPROVED"};
 const attempts=[{id:"t1",answers:[{questionId:"q",alternativeId:"a",alternative:q.alternatives[0]}]},{id:"t2",answers:[{questionId:"q",alternativeId:"b",alternative:q.alternatives[1]}]},{id:"t3",answers:[{questionId:"q",alternativeId:null,alternative:null}]}];
 let row=null,foreign=false;const audits=[];
 const tx={
  institutionTeamMember:{findFirst:async({where})=>[teacher,manager,other].find(m=>m.id===where.id&&m.institutionId===where.institutionId&&m.active)},
  student:{findFirst:async()=>school,findMany:async()=>[{id:school.id}]},
  institutionProfile:{findUnique:async()=>profile},
  $queryRaw:async(_,id,tenant)=>{assert.equal(id,"exam");assert.equal(tenant,school.id)},
  simulation:{findFirst:async({where})=>where.ownerInstitutionId===school.id&&(!where.createdByInstitutionMemberId||where.createdByInstitutionMemberId===teacher.id)?sim:null,update:async()=>sim},
  institutionAnswerKeyCorrection:{
   findUnique:async({where})=>row&&((where.id===row.id)||(where.institutionId_requestKey?.requestKey===row.requestKey))?row:null,
   findFirst:async({where})=>row&&where.institutionId===school.id&&(!where.id||where.id===row.id)&&(!where.status||where.status===row.status)?row:null,
   create:async({data})=>(row={id:"request",status:"PENDING",...data}),
   updateMany:async({where,data})=>{if(where.status!==row.status)return {count:0};row={...row,...data};return {count:1}},
  },
  attempt:{count:async({where})=>where.OR?Number(foreign):attempts.length,findMany:async({where,cursor})=>{assert.equal(where.institutionId,school.id);return cursor?[]:attempts;}},
  attemptAnswer:{count:async()=>0},
  question:{update:async({where,data})=>{assert.equal(where.id,q.id);Object.assign(q,data);return q;}},
  institutionAnswerKeyCorrectionResult:{createMany:async({data})=>audits.push(...data)},
  alternative:{updateMany:async()=>{q.alternatives.forEach(a=>a.isCorrect=false)},update:async({where,data})=>{Object.assign(q.alternatives.find(a=>a.id===where.id),data)}}
 };
 return {sim,attempts,audits,$transaction:async fn=>fn(tx),foreign:()=>foreign=true};
}
const payload={requestKey:"unique",reason:"Gabarito incorreto",changes:[{questionId:"q",alternativeId:"b"}]};
test("request is immutable and idempotent; teacher cannot approve or request colleague exam",async()=>{
 const db=fake();
 await assert.rejects(()=>svc.request(db,actor(other),"exam",payload),{status:404});
 const {correction}=await svc.request(db,actor(teacher),"exam",payload);
 assert.equal(correction.status,"PENDING");assert.equal(db.sim.questions[0].alternatives[0].isCorrect,true);
 assert.equal((await svc.request(db,actor(teacher),"exam",payload)).correction.id,correction.id);
 await assert.rejects(()=>svc.decide(db,actor(teacher),correction.id,{status:"APPROVED",reason:"ok"}),{status:403});
 assert.equal(db.audits.length,0);
});
test("approved recalculation preserves submitted answer IDs and logs old/new; replay cannot double apply",async()=>{
 const db=fake();const {correction}=await svc.request(db,actor(teacher),"exam",payload);
 const response=await svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Verified"});
 assert.equal(response.correction.affectedAttempts,3);
 assert.deepEqual(db.audits.map(a=>[a.attemptId,a.previousCorrect,a.newCorrect,a.totalQuestions]),[["t1",1,0,1],["t2",0,1,1],["t3",0,0,1]]);
 assert.deepEqual(db.attempts.map(a=>a.answers[0].alternativeId),["a","b",null]);
 assert.equal(db.sim.questions[0].alternatives[1].isCorrect,true);
 await svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Verified"});assert.equal(db.audits.length,3);
});
test("foreign or personal historical attempts block correction; rejection never changes gabarito",async()=>{
 const db=fake();const {correction}=await svc.request(db,actor(teacher),"exam",payload);db.foreign();
 await assert.rejects(()=>svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Verified"}),{status:409});
 assert.equal(db.audits.length,0);assert.equal(db.sim.questions[0].alternatives[0].isCorrect,true);
 const r=await svc.decide(db,actor(manager),correction.id,{status:"REJECTED",reason:"Conflict"});
 assert.equal(r.correction.status,"REJECTED");assert.equal(db.audits.length,0);
});
test("duplicate, foreign, or already-correct alternatives rejected",()=>{
 const {sim}=fake();
 for(const changes of [[{questionId:"q",alternativeId:"a"}],[{questionId:"q",alternativeId:"foreign"}],[{questionId:"q",alternativeId:"b"},{questionId:"q",alternativeId:"b"}]])assert.throws(()=>svc.parseChanges(sim,changes));
});

test("text-only correction preserves the answer key, grades, and submitted IDs",async()=>{
 const db=fake(),q=db.sim.questions[0];
 const data={requestKey:"text",reason:"Corrigir digitação",changes:[{questionId:"q",statement:"Enunciado com erro",alternatives:[{id:"a",text:"Primeira"}]}]};
 const {correction}=await svc.request(db,actor(teacher),"exam",data);
 assert.equal(q.statement,"Enunciado com eror");
 assert.equal(correction.changes[0].statementChange.oldText,"Enunciado com eror");
 assert.equal(correction.changes[0].alternativeChanges[0].oldText,"Primeirra");
 assert.equal((await svc.request(db,actor(teacher),"exam",data)).correction.id,correction.id);
 const result=await svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Revisado"});
 assert.equal(result.correction.affectedAttempts,0);assert.equal(db.audits.length,0);
 assert.equal(q.statement,"Enunciado com erro");assert.equal(q.alternatives[0].text,"Primeira");
 assert.equal(q.alternatives[0].isCorrect,true);assert.equal(q.alternatives[1].isCorrect,false);
 assert.deepEqual(db.attempts.map(a=>a.answers[0].alternativeId),["a","b",null]);
});
test("combined wording and answer-key correction recalculates while stale wording blocks approval",async()=>{
 const db=fake(),q=db.sim.questions[0];
 const data={requestKey:"mixed",reason:"Correção",changes:[{questionId:"q",statement:"Enunciado revisado",alternativeId:"b",alternatives:[{id:"b",text:"Nova segunda"}]}]};
 const {correction}=await svc.request(db,actor(teacher),"exam",data);
 q.statement="Mudança concorrente";
 await assert.rejects(()=>svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Revisado"}),{status:409});
 assert.equal(q.alternatives[0].isCorrect,true);
 q.statement="Enunciado com eror";
 const result=await svc.decide(db,actor(manager),correction.id,{status:"APPROVED",reason:"Revisado"});
 assert.equal(result.correction.affectedAttempts,3);
 assert.equal(q.statement,"Enunciado revisado");assert.equal(q.alternatives[1].text,"Nova segunda");assert.equal(q.alternatives[1].isCorrect,true);
});
test("rejects foreign alternative wording and empty statement",()=>{
 const {sim}=fake();
 assert.throws(()=>svc.parseChanges(sim,[{questionId:"q",alternatives:[{id:"other",text:"Teste"}]}]));
 assert.throws(()=>svc.parseChanges(sim,[{questionId:"q",statement:" "}]));
});
