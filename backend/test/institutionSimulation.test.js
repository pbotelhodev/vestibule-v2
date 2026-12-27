const test=require("node:test"),assert=require("node:assert/strict");
const schoolExams=require("../src/services/InstitutionSimulationService");
const {getSimulation:globalExam}=require("../src/services/StaffSimulationService");

const profile={institutionId:"school-a",planStatus:"ACTIVE",planStartsAt:new Date("2000-01-01"),planEndsAt:new Date("2200-01-01"),moduleIds:["simulados","simulados_proprios"]};
const school={id:"school-a",name:"QA",email:"qa@example.invalid",institutionCode:"school-a",status:"ACTIVE",role:"INSTITUTION",deletedAt:null};
const fixture=()=>({title:"Exam",subject:"MATEMATICA",timePerQuestionsSecond:180,questions:[{statement:"1 + 1?",topic:"Aritmética",subject:"MATEMATICA",alternatives:[{text:"2",isCorrect:true},{text:"3",isCorrect:false}]}]});
const member=(id,role,subjects=["MATEMATICA"])=>({id,institutionId:school.id,name:id,email:id+"@example.invalid",passwordHash:"hash",role,subjects,active:true});
const teacher=member("teacher","TEACHER"),manager=member("manager","MANAGER"),colleague=member("colleague","TEACHER");
const actor=m=>({institution:school,contract:profile,member:m});
function fakeDb(){
 const calls=[],audits=[];let current=null;
 const state={...profile};
 const make=(data,extra={})=>{
 const {questions,...meta}=data;const next=questions?questions.create.map(({alternatives,...q})=>({...q,alternatives:alternatives.create})):current?.questions||[];
 current={...current,...meta,...extra,questions:next,_count:{attempts:current?._count?.attempts||0,questions:next.length}};return current;
 };
 const tx={
  institutionTeamMember:{findFirst:async({where})=>[teacher,manager,colleague].find(m=>m.id===where.id&&m.institutionId===where.institutionId&&m.active)},
  student:{findFirst:async()=>school,findMany:async()=>[{id:school.id}]},
  institutionProfile:{findUnique:async()=>state},
  simulation:{
   findFirst:async({where})=>{calls.push(["read",where]);return current;},
   findUnique:async()=>current,
   create:async({data})=>make(data,{id:"exam",deletedAt:null}),
   update:async({data,where})=>{assert.equal(where.ownerInstitutionId,school.id);return make(data);},
  },
  $queryRaw:async(_,id,tenant)=>{calls.push(["lock",id,tenant]);},
  staffAudit:{create:async({data})=>{audits.push(data);assert.equal(data.details.institutionId,school.id);}},
  alternative:{deleteMany:async()=>calls.push("delete-answers")},
  question:{deleteMany:async()=>calls.push("delete-questions")},
 };
 return {...tx,$transaction:async work=>typeof work==="function"?work(tx):Promise.all(work),calls,audits,state,setAttempts:count=>{current._count.attempts=count},setOwner:id=>{current.ownerInstitutionId=id}};
}
test("teachers only own subject drafts; cannot publish or access colleague's work",async()=>{
 const db=fakeDb();
 await assert.rejects(()=>schoolExams.createSimulation(db,actor(teacher),{...fixture(),published:true}),{status:403});
 const wrong=fixture();wrong.questions[0].subject="FISICA";
 await assert.rejects(()=>schoolExams.createSimulation(db,actor(teacher),wrong),{status:403});
 await assert.rejects(()=>schoolExams.createSimulation(db,actor(teacher),{...fixture(),ownerInstitutionId:"foreign"}),{statusCode:400});
 const {simulation}=await schoolExams.createSimulation(db,actor(teacher),fixture());
 assert.equal(simulation.ownerInstitutionId,school.id);assert.equal(simulation.requiredPlan,"FREE");assert.equal(simulation.reviewStatus,"DRAFT");
 await assert.rejects(()=>schoolExams.getSimulation(db,actor(colleague),simulation.id),{status:404});
 await assert.rejects(()=>globalExam(db,simulation.id),{statusCode:404});
 const {simulation:pending}=await schoolExams.submitSimulation(db,actor(teacher),simulation.id);assert.equal(pending.reviewStatus,"PENDING");
 await assert.rejects(()=>schoolExams.approveSimulation(db,actor(teacher),simulation.id),{status:403});
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(teacher),simulation.id,{title:"Change"}),{status:409});
 const {simulation:published}=await schoolExams.approveSimulation(db,actor(manager),simulation.id);assert(published.published);
 db.setAttempts(1);
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(manager),simulation.id,{questions:fixture().questions,published:true}),{status:409});
 assert(!db.calls.includes("delete-questions"));
 await schoolExams.archiveSimulation(db,actor(manager),simulation.id);
 await assert.rejects(()=>schoolExams.getSimulation(db,actor(manager),simulation.id),{status:404});
 const {simulation:restored}=await schoolExams.restoreSimulation(db,actor(manager),simulation.id);assert.equal(restored.published,false);assert.equal(restored.reviewStatus,"DRAFT");
 assert(db.calls.filter(entry=>entry[0]==="lock").every(([,id,tenant])=>id===simulation.id&&tenant===school.id));
});
test("tenant IDs and live entitlement gate every write",async()=>{
 const db=fakeDb();const {simulation}=await schoolExams.createSimulation(db,actor(manager),{...fixture(),published:true});
 db.setOwner("foreign");await assert.rejects(()=>schoolExams.getSimulation(db,actor(manager),simulation.id),{status:404});
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(manager),simulation.id,{title:"Cross-school"}),{status:404});
 db.setOwner(school.id);db.state.moduleIds=["simulados","simulados_vestibule"];
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(manager),simulation.id,{title:"Contract changed"}),{status:403});
 assert.equal((await schoolExams.getSimulation(db,actor(manager),simulation.id)).simulation.title,fixture().title);
});

test("teacher chooses a fixed exam duration or calculated per-question duration",async()=>{
 const db=fakeDb();
 for(const totalTimeSeconds of [0,59,61,86401,"3600"])await assert.rejects(()=>schoolExams.createSimulation(db,actor(teacher),{...fixture(),totalTimeSeconds}),{statusCode:400});
 const {simulation}=await schoolExams.createSimulation(db,actor(teacher),{...fixture(),totalTimeSeconds:3600});
 assert.equal(simulation.totalTimeSeconds,3600);
 const updated=await schoolExams.updateSimulation(db,actor(teacher),simulation.id,{totalTimeSeconds:null,timePerQuestionsSecond:180});
 assert.equal(updated.simulation.totalTimeSeconds,null);
 assert.equal(updated.simulation.timePerQuestionsSecond,180);
 await schoolExams.submitSimulation(db,actor(teacher),simulation.id);
 await schoolExams.approveSimulation(db,actor(manager),simulation.id);
 db.setAttempts(1);
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(manager),simulation.id,{totalTimeSeconds:900,published:true}),{status:409});
});

test("question bank requires contract, school ownership and teacher subject, copies notes for the chosen question",async()=>{
 const ctx={...actor(teacher),contract:{...profile,moduleIds:[...profile.moduleIds,"questoes"]}};
 assert.throws(()=>schoolExams.bankWhere(actor(teacher)),{status:403});
 assert.throws(()=>schoolExams.bankWhere(ctx,{subject:"FISICA"}),{status:403});
 const query=schoolExams.bankWhere(ctx,{subject:"MATEMATICA",topic:"Aritm",search:"2",excludeSimulationId:"current"});
 assert.equal(query.simulation.ownerInstitutionId,school.id);assert.equal(query.simulation.deletedAt,null);assert.equal(query.simulation.id.not,"current");
 assert.deepEqual(query.simulation.OR[0],{published:true,reviewStatus:"APPROVED"});
 assert.equal(query.simulation.OR[1].createdByInstitutionMemberId,teacher.id);
 let actual;const row={id:"q",order:3,subject:"MATEMATICA",topic:"Aritmética",statement:"1 + 1?",alternatives:[{text:"2",isCorrect:true}],simulation:{id:"source",title:"Prova",references:[{from:1,to:2,text:"irrelevant"},{from:3,to:null,text:"current"}]}};
 const db={question:{findMany:async({where})=>{actual=where;return [row]},count:async()=>1},$transaction:async values=>Promise.all(values)};
 const result=await schoolExams.listQuestionBank(db,ctx,{subject:"MATEMATICA",query:"2",topic:"Aritm"});
 assert.equal(actual.simulation.ownerInstitutionId,school.id);
 assert.equal(result.total,1);assert.equal(result.items[0].sourceSimulationId,"source");assert.equal(result.items[0].references.length,1);assert.equal(result.items[0].references[0].text,"current");
 assert.equal(result.items[0].alternatives[0].isCorrect,true);
});

test("institutional 180 question limit remains unchanged on creation and updates",async()=>{
 const base=fixture(),questions=Array.from({length:180},(_,i)=>({...base.questions[0],statement:"Institution fixture "+(i+1)}));
 const db=fakeDb();
 await assert.rejects(()=>schoolExams.createSimulation(db,actor(teacher),{...base,questions:[...questions,questions[0]]}),{statusCode:400});
 const created=await schoolExams.createSimulation(db,actor(teacher),{...base,questions});
 assert.equal(created.simulation.questions.length,180);
 const refs=Array.from({length:40},(_,i)=>({from:i+1,to:i+1,text:"Reference "+(i+1)}));
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(teacher),created.simulation.id,{references:[...refs,refs[0]]}),{statusCode:400});
 const updated=await schoolExams.updateSimulation(db,actor(teacher),created.simulation.id,{references:refs});
 assert.equal(updated.simulation.references.length,40);
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(teacher),created.simulation.id,{questions:[...questions,questions[0]]}),{statusCode:400});
 await assert.rejects(()=>schoolExams.updateSimulation(db,actor(teacher),created.simulation.id,{references:[{from:181,to:null,text:"Outside limit"}]}),{statusCode:400});
});
