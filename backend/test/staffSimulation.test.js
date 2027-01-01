const test=require("node:test");
const assert=require("node:assert/strict");
const {normalizeSimulation,createSimulation,updateSimulation,listSimulations,submitSimulation,approveSimulation,rejectSimulation,archiveSimulation,restoreSimulation,purgeSimulation,getSimulation}=require("../src/services/StaffSimulationService");
const admin={studentId:"reviewer",active:true,role:"ADMIN",roles:["ADMIN"]},content={studentId:"creator",active:true,role:"CONTENT",roles:["CONTENT"]},multi={...content,role:"SALES",roles:["SALES","CONTENT"]};
const fixture=()=>({title:"  Matemática  ",description:"Revisão",subject:"matematica",requiredPlan:"pro",published:true,timePerQuestionsSecond:180,questions:[{statement:"Quanto é 1 + 1?",topic:"Aritmética",subject:"MATEMATICA",alternatives:[{text:"2",isCorrect:true},{text:"3",isCorrect:false}]}]});
test("validates and normalizes enums, strings, order, letters and defaults",()=>{
 const data=normalizeSimulation(fixture());
 assert.equal(data.title,"Matemática");assert.equal(data.requiredPlan,"PRO");
 assert.equal(data.questions[0].order,1);assert.equal(data.questions[0].alternatives[0].letter,"A");assert.equal(data.questions[0].alternatives[0].isCorrect,true);
 assert.equal(data.questions[0].imageUrl,null);
 const draft=fixture();delete draft.published;delete draft.questions;
 assert.deepEqual(normalizeSimulation(draft).questions,[]);assert.equal(normalizeSimulation(draft).published,false);
});
test("rejects publication without questions and invalid payload fields",()=>{
 for(const patch of [{title:" "},{timePerQuestionsSecond:"180"},{timePerQuestionsSecond:0},{timePerQuestionsSecond:4000},{subject:"INVALID"},{requiredPlan:"ADMIN"},{published:"true"},{questions:[]},{questions:null},{publicId:"abc"}]){
  assert.throws(()=>normalizeSimulation({...fixture(),...patch}),{statusCode:400});
 }
 assert.throws(()=>normalizeSimulation({published:true,questions:[]},true),{statusCode:400});
 assert.throws(()=>normalizeSimulation({},true),{statusCode:400});
});
test("rejects incorrect answer cardinality, unsafe URLs, malformed question metadata",()=>{
 const invalid=[{alternatives:[{text:"a",isCorrect:false},{text:"b",isCorrect:false}]},{alternatives:[{text:"a",isCorrect:true},{text:"b",isCorrect:true}]},{alternatives:[{text:"a",isCorrect:true}]},{alternatives:[{text:"a",isCorrect:true},{text:"b",isCorrect:"false"}]},{imageUrl:"javascript:alert(1)"},{imageUrl:"data:image/svg+xml,<svg/>"},{imageUrl:"//evil.example/a.png"},{imageUrl:"https://127.0.0.1/a.png"},{imageUrl:"https://username:password@evil.example/a.png"},{imageUrl:"/assets/%2e%2e/test.png"},{imageUrl:"https://example.local/photo.png"},{topic:""},{order:2}];
 for(const patch of invalid){const input=fixture();Object.assign(input.questions[0],patch);assert.throws(()=>normalizeSimulation(input),{statusCode:400});}
 const input=fixture();input.questions[0].imageUrl="https://example.org/photo.png";assert.equal(normalizeSimulation(input).questions[0].imageUrl,input.questions[0].imageUrl);
});
function fakeDb(attempts=0,questions=null,status="DRAFT"){
 const calls=[],audits=[];
 const initialQuestions=questions??normalizeSimulation(fixture()).questions;
 const previous={id:"sim",title:"Original",published:status==="APPROVED",reviewStatus:status,submittedAt:status==="DRAFT"?null:new Date(),submittedBy:status==="DRAFT"?null:"creator",reviewedAt:null,reviewedBy:null,rejectionReason:null,_count:{attempts,questions:initialQuestions.length},questions:initialQuestions};
 let current=previous;
 const unwrap=rows=>rows.map(({alternatives,...q})=>({...q,alternatives:alternatives.create}));
 const replace=(data,extra={})=>{
   const {questions:nested,...meta}=data;const nextQuestions=nested?unwrap(nested.create):current.questions;
   current={...current,...meta,...extra,questions:nextQuestions,_count:{attempts,questions:nextQuestions.length}};
   return current;
 };
 const tx={
  $queryRaw:async()=>{calls.push("lock");},
  simulation:{
    findUnique:async()=>current,
    create:async({data})=>{calls.push("create");assert.match(data.publicId,/^[a-f0-9-]{36}$/);return replace(data,{id:"new"});},
    update:async({data})=>{calls.push("update");return replace(data);},
    delete:async()=>{calls.push("delete-simulation");current=null;},
  },
  alternative:{deleteMany:async()=>calls.push("delete-alternatives")},
  question:{deleteMany:async()=>calls.push("delete-questions")},
  staffAudit:{findFirst:async()=>null,create:async({data})=>{calls.push("audit");audits.push(data);assert.ok(["creator","reviewer"].includes(data.actorStudentId));assert.equal(data.targetType,"Simulation");}},
 };
 return {calls,audits,simulation:tx.simulation,$transaction:async(fn)=>fn(tx)};
}
test("administrator direct publication includes nested validated content and approval audit",async()=>{
 const db=fakeDb();const {simulation}=await createSimulation(db,fixture(),admin);assert.equal(simulation.id,"new");assert.equal(simulation.published,true);assert.equal(simulation.reviewStatus,"APPROVED");assert.equal(simulation.reviewedBy,admin.studentId);assert.equal(simulation.questions[0].alternatives[0].isCorrect,true);assert.deepEqual(db.calls,["create","audit","audit"]);assert.deepEqual(db.audits.map(x=>x.action),["SIMULATION_CREATE","SIMULATION_APPROVE"]);
});
test("content create saves a draft; direct publication is forbidden even for commercial/content",async()=>{
 const db=fakeDb();
 await assert.rejects(()=>createSimulation(db,fixture(),content),{statusCode:403});
 await assert.rejects(()=>createSimulation(db,fixture(),multi),{statusCode:403});
 assert.deepEqual(db.calls,[]);
 const {simulation}=await createSimulation(db,{...fixture(),published:false},multi);
 assert.equal(simulation.published,false);assert.equal(simulation.reviewStatus,"DRAFT");assert.equal(simulation.reviewedBy,null);
 assert.deepEqual(db.audits.map(x=>x.action),["SIMULATION_CREATE"]);
});
test("attempted simulations reject substantive changes before deletes but allow safe metadata",async()=>{
 const db=fakeDb(1);
 for(const patch of [{questions:fixture().questions},{subject:"GERAL"},{requiredPlan:"FREE"},{timePerQuestionsSecond:120}]){
   await assert.rejects(()=>updateSimulation(db,"sim",patch,admin),{statusCode:409});
 }
 assert.equal(db.calls.includes("delete-questions"),false);
 db.calls.length=0;
 const result=await updateSimulation(db,"sim",{title:"Revisão",description:null,published:true},admin);assert.equal(result.simulation.title,"Revisão");assert.equal(result.simulation.reviewStatus,"APPROVED");assert.deepEqual(db.calls,["lock","update","audit","audit"]);
});
test("draft modification replaces nested questions only before attempts and audits; empty draft cannot publish or submit",async()=>{
 const db=fakeDb();await updateSimulation(db,"sim",{questions:fixture().questions},content);assert.deepEqual(db.calls,["lock","delete-alternatives","delete-questions","update","audit"]);
 const empty=fakeDb(0,[]);await assert.rejects(()=>updateSimulation(empty,"sim",{published:true},admin),{statusCode:400});
 await assert.rejects(()=>submitSimulation(empty,"sim",content),{statusCode:400});assert.deepEqual(empty.calls,["lock","lock"]);
});
test("CONTENT cannot PATCH a direct publication, pending review or approved exam",async()=>{
 const draft=fakeDb();await assert.rejects(()=>updateSimulation(draft,"sim",{published:true},multi),{statusCode:403});assert.deepEqual(draft.calls,[]);
 for(const status of ["PENDING","APPROVED"]){
   const db=fakeDb(0,null,status);
   await assert.rejects(()=>updateSimulation(db,"sim",{title:"Troca"},multi),{statusCode:403});
   assert.equal(db.calls.includes("update"),false);
 }
 const pending=fakeDb(0,null,"PENDING");
 await assert.rejects(()=>updateSimulation(pending,"sim",{published:true},admin),{statusCode:409});
 await assert.rejects(()=>updateSimulation(pending,"sim",{title:"Troca"},admin),{statusCode:409});
});
test("submit, reject, edit, resubmit and approve flow publishes only after admin review",async()=>{
 const db=fakeDb();
 let result=await submitSimulation(db,"sim",multi);
 assert.equal(result.simulation.reviewStatus,"PENDING");assert.equal(result.simulation.published,false);assert.equal(result.simulation.submittedBy,content.studentId);assert.ok(result.simulation.submittedAt instanceof Date);
 await assert.rejects(()=>approveSimulation(db,"sim",multi),{statusCode:403});
 await assert.rejects(()=>rejectSimulation(db,"sim",{reason:"reason"},content),{statusCode:403});
 await assert.rejects(()=>rejectSimulation(db,"sim",{reason:""},admin),{statusCode:400});
 await assert.rejects(()=>rejectSimulation(db,"sim",{reason:"x".repeat(501)},admin),{statusCode:400});
 result=await rejectSimulation(db,"sim",{reason:"  Corrigir questão  "},admin);
 assert.equal(result.simulation.reviewStatus,"REJECTED");assert.equal(result.simulation.published,false);assert.equal(result.simulation.reviewedBy,admin.studentId);assert.equal(result.simulation.rejectionReason,"Corrigir questão");
 result=await updateSimulation(db,"sim",{title:"Revisto"},content);
 assert.equal(result.simulation.reviewStatus,"DRAFT");assert.equal(result.simulation.submittedAt,null);assert.equal(result.simulation.reviewedBy,null);assert.equal(result.simulation.rejectionReason,null);
 result=await submitSimulation(db,"sim",content);assert.equal(result.simulation.published,false);
 result=await approveSimulation(db,"sim",admin);
 assert.equal(result.simulation.reviewStatus,"APPROVED");assert.equal(result.simulation.published,true);assert.equal(result.simulation.submittedBy,content.studentId);assert.equal(result.simulation.reviewedBy,admin.studentId);
 assert.deepEqual(db.audits.map(x=>x.action),["SIMULATION_SUBMIT","SIMULATION_REJECT","SIMULATION_UPDATE","SIMULATION_SUBMIT","SIMULATION_APPROVE"]);
 await assert.rejects(()=>approveSimulation(db,"sim",admin),{statusCode:409});
 assert.equal(db.audits.filter(x=>x.action==="SIMULATION_APPROVE").length,1);
});
test("administrator unpublishes to DRAFT without deleting historical attempts or questions",async()=>{
 const db=fakeDb(4,null,"APPROVED");const {simulation}=await updateSimulation(db,"sim",{published:false},admin);
 assert.equal(simulation.reviewStatus,"DRAFT");assert.equal(simulation.published,false);assert.equal(simulation._count.attempts,4);assert.equal(simulation._count.questions,1);assert.equal(simulation.submittedBy,null);assert.equal(simulation.reviewedBy,null);assert.equal(db.calls.includes("delete-questions"),false);assert.equal(db.audits.at(-1).action,"SIMULATION_UNPUBLISH");
});
test("pagination validates filters and returns review state counts",async()=>{
 for(const query of [{page:"-1"},{pageSize:"101"},{page:"1.5"},{query:["a"]},{reviewStatus:"LIVE"},{reviewStatus:["APPROVED"]}])await assert.rejects(()=>listSimulations({},query),{statusCode:400});
 const db={simulation:{findMany:async options=>{assert.equal(options.skip,5);assert.equal(options.take,5);assert.equal(options.select._count.select.attempts,true);assert.equal(options.select.reviewStatus,true);assert.equal(options.where.reviewStatus,"PENDING");assert.equal(options.where.OR[0].title.contains,"teste");return [{id:"a"}]},count:async()=>6,groupBy:async options=>{assert.equal(options.where.reviewStatus,undefined);return [{reviewStatus:"PENDING",_count:{_all:6}},{reviewStatus:"DRAFT",_count:{_all:2}}]}},$transaction:async ops=>Promise.all(ops)};
 assert.deepEqual(await listSimulations(db,{query:"teste",page:"2",pageSize:"5",reviewStatus:"PENDING"}),{items:[{id:"a"}],total:6,page:2,pageSize:5,stats:{DRAFT:2,PENDING:6,APPROVED:0,REJECTED:0}});
});


test("staff simulations are guarded by real ADMIN/CONTENT middleware and reject SALES",async()=>{
 const {createStaffSimulationRouter}=require("../src/routes/StaffSimulationRoute");
 const {createStaffIdentity,requireStaffRole}=require("../src/middlewares/staffIdentity");
 const {issueStaffToken}=require("../src/services/staffJwt");
 const {createHash}=require("node:crypto");
 process.env.JWT_SECRET ||= "test-only-staff-key-never-for-production-1234567";
 const sessions=new Map();
 const db={staffSession:{findUnique:async({where})=>sessions.get(where.tokenHash)||null}};
 const router=createStaffSimulationRouter(db,requireStaffRole);
 const gate=router.stack[0];
 assert.ok(gate.match("/simulations"));assert.ok(gate.match("/simulations/id"));
 assert.equal(router.stack.slice(1).length,11);
 assert.ok(gate.match("/simulations/enem/catalog"));
 assert.ok(router.stack.some(layer=>layer.route?.path==="/simulations/enem/catalog"));
 const identity=createStaffIdentity(db);
 async function run(id){
   let req={get:()=>""};
   if(id){
     const {token,expiresAt}=issueStaffToken(id);
     if(["ADMIN","CONTENT","SALES","AFFILIATE"].includes(id)) sessions.set(createHash("sha256").update(token).digest("hex"),{id:"session-"+id,studentId:id,expiresAt,staff:{studentId:id,username:"username-"+id,role:id,active:true,student:{id,role:"STUDENT",status:"ACTIVE"}}});
     req={get:()=> "Bearer "+token};
   }
   let status=200,passed=false;
   const res={set(){return this;},status(n){status=n;return this;},json(){return this;}};
   await identity(req,res,error=>{if(error)throw error;return gate.handle(req,res,()=>{passed=true;});});
   return {status,passed};
 }
 assert.deepEqual(await run(null),{status:401,passed:false});
 assert.deepEqual(await run("OTHER"),{status:401,passed:false});
 assert.deepEqual(await run("SALES"),{status:403,passed:false});
 assert.deepEqual(await run("AFFILIATE"),{status:403,passed:false});
 assert.deepEqual(await run("ADMIN"),{status:200,passed:true});
 assert.deepEqual(await run("CONTENT"),{status:200,passed:true});
});

test("secondary CONTENT role reaches simulation gate while coupon-only roles do not",async()=>{
 const {createStaffSimulationRouter}=require("../src/routes/StaffSimulationRoute");
 const {requireStaffRole}=require("../src/middlewares/staffIdentity");
 const router=createStaffSimulationRouter({},requireStaffRole);
 const gate=router.stack[0];
 for(const [roles,expected] of [
   [["SALES","CONTENT"],true],
   [["AFFILIATE","CONTENT"],true],
   [["SALES","AFFILIATE","CONTENT"],true],
   [["SALES","AFFILIATE"],false],
   [["ADMIN","CONTENT"],false],
   [[],false]
 ]){
   let passed=false,status=200;
   await gate.handle({staff:{active:true,role:"SALES",roles}},{status(n){status=n;return this;},json(){return this;}},()=>{passed=true;});
   assert.equal(passed,expected);
   assert.equal(status,expected?200:403);
 }
});

test("review approval and rejection routes have their own ADMIN-only gate",async()=>{
 const {createStaffSimulationRouter}=require("../src/routes/StaffSimulationRoute");
 const {requireStaffRole}=require("../src/middlewares/staffIdentity");
 const router=createStaffSimulationRouter({},requireStaffRole);
 for(const path of ["/simulations/:id/approve","/simulations/:id/reject","/simulations/:id","/simulations/:id/restore","/simulations/:id/permanent"]){
   const layer=router.stack.find(x=>x.route?.path===path && (path!=="/simulations/:id"||x.route.methods.delete));
   assert.ok(layer);assert.equal(layer.route.stack.length,2);
   const gate=layer.route.stack[0].handle;
   for(const [roles,allowed] of [[["ADMIN"],true],[["CONTENT"],false],[["SALES","CONTENT"],false],[["ADMIN","CONTENT"],false]]){
     let passed=false,status=200;
     await gate({staff:{active:true,role:roles[0],roles}},{status(n){status=n;return this;},json(){return this;}},()=>{passed=true;});
     assert.equal(passed,allowed);assert.equal(status,allowed?200:403);
   }
 }
});

test("student-visible catalog and exam queries do not expose private review metadata",async()=>{
 const {findSimulationCatalog,findSimulationExam}=require("../src/services/SimulationService");
 const database={simulation:{findMany:async q=>{
  assert.deepEqual(q.where,{published:true,reviewStatus:"APPROVED",deletedAt:null,ownerInstitutionId:null});
  assert.deepEqual(q.orderBy,[{reviewedAt:{sort:"desc",nulls:"last"}},{createdAt:"desc"},{id:"asc"}]);
  assert.equal(q.include,undefined);
  for(const key of ["submittedBy","submittedAt","reviewedBy","reviewedAt","rejectionReason"])assert.equal(q.select[key],undefined);
  return [];
 },findFirst:async q=>{assert.deepEqual(q.where,{publicId:"test",published:true,reviewStatus:"APPROVED",deletedAt:null,ownerInstitutionId:null});assert.equal(q.select.reviewedBy,undefined);return null;}}};
 assert.deepEqual(await findSimulationCatalog(database),[]);
 assert.equal(await findSimulationExam("test",{id:"student"},database),null);
});

test("admin archives without removing questions or historical attempts; restore is unpublished",async()=>{
 const db=fakeDb(2,null,"APPROVED");
 await assert.rejects(()=>archiveSimulation(db,"sim",content),{statusCode:403});
 await assert.rejects(()=>listSimulations(db,{reviewStatus:"TRASH"},content),{statusCode:403});
 const {simulation}=await archiveSimulation(db,"sim",admin);
 assert.ok(simulation.deletedAt instanceof Date);assert.equal(simulation.published,false);assert.equal(simulation._count.attempts,2);
 assert.equal(db.calls.includes("delete-questions"),false);
 await assert.rejects(()=>getSimulation(db,"sim"),{statusCode:404});
 await assert.rejects(()=>updateSimulation(db,"sim",{title:"try"},admin),{statusCode:404});
 await assert.rejects(()=>purgeSimulation(db,"sim",admin),{statusCode:409});
 const restored=await restoreSimulation(db,"sim",admin);
 assert.equal(restored.simulation.deletedAt,null);assert.equal(restored.simulation.published,false);assert.equal(restored.simulation.reviewStatus,"DRAFT");
 assert.equal(restored.simulation._count.attempts,2);
});
test("permanent removal only from trash with no attempts, with audit",async()=>{
 const db=fakeDb();
 await assert.rejects(()=>purgeSimulation(db,"sim",admin),{statusCode:409});
 await archiveSimulation(db,"sim",admin);
 await assert.rejects(()=>purgeSimulation(db,"sim",content),{statusCode:403});
 assert.deepEqual(await purgeSimulation(db,"sim",admin),{deleted:true,id:"sim"});
 assert.deepEqual(db.calls.slice(-5),["lock","delete-alternatives","delete-questions","delete-simulation","audit"]);
 assert.equal(db.audits.at(-1).action,"SIMULATION_PURGE");
});
test("trash listing is admin-only and active listing filters deletedAt",async()=>{
 const calls=[];
 const db={simulation:{findMany:async q=>{calls.push(q.where);return []},count:async()=>0,groupBy:async()=>[]},$transaction:async ops=>Promise.all(ops)};
 await listSimulations(db,{},content);await listSimulations(db,{reviewStatus:"TRASH"},admin);
 assert.deepEqual(calls,[{ownerInstitutionId:null,deletedAt:null},{ownerInstitutionId:null,deletedAt:{not:null}}]);
});

test("mixed A-D and A-E preserve exact answer counts, letters and keys; legacy 2-8 remains valid",async()=>{
 const input=fixture();
 const make=n=>({...input.questions[0],alternatives:Array.from({length:n},(_,i)=>({text:String(i),letter:String.fromCharCode(65+i),isCorrect:i===n-1}))});
 input.questions=[make(4),make(5)];
 const normalized=normalizeSimulation(input);
 assert.deepEqual(normalized.questions.map(q=>q.alternatives.map(a=>a.letter).join("")),["ABCD","ABCDE"]);
 assert.deepEqual(normalized.questions.map(q=>q.alternatives.find(a=>a.isCorrect).letter),["D","E"]);
 const db=fakeDb();const {simulation}=await createSimulation(db,input,admin);
 assert.equal(simulation.published,true);
 assert.deepEqual(simulation.questions.map(q=>q.alternatives.length),[4,5]);
 for(const n of [2,3,6,7,8])assert.equal(normalizeSimulation({...input,questions:[make(n)]}).questions[0].alternatives.length,n);
 for(const n of [1,9])assert.throws(()=>normalizeSimulation({...input,questions:[make(n)]}),{statusCode:400});
 const wrong=make(4);wrong.alternatives[3].letter="E";
 assert.throws(()=>normalizeSimulation({...input,questions:[wrong]}),{statusCode:400});
});
test("personal staff can create, submit, approve and reference 300 questions; 301 rejected",async()=>{
 const base=fixture(),questions=Array.from({length:300},(_,i)=>({...base.questions[0],statement:"Official fixture item "+(i+1)}));
 const references=Array.from({length:60},(_,i)=>({from:i*5+1,to:i*5+5,title:"Reference "+(i+1),text:"Shared context"}));
 const input={...base,questions,references,totalTimeSeconds:18000,published:false};
 const normalized=normalizeSimulation(input);
 assert.equal(normalized.questions.length,300);assert.equal(normalized.questions[299].order,300);
 assert.equal(normalized.references.length,60);assert.equal(normalized.references[59].to,300);assert.equal(normalized.totalTimeSeconds,18000);
 assert.throws(()=>normalizeSimulation({...input,questions:[...questions,questions[0]]}),{statusCode:400});
 assert.throws(()=>normalizeSimulation({...input,references:[{...references[0],to:301}]}),{statusCode:400});
 assert.throws(()=>normalizeSimulation({...input,references:[...references,references[0]]}),{statusCode:400});
 const db=fakeDb(),created=await createSimulation(db,input,multi);
 assert.equal(created.simulation.questions.length,300);
 const submitted=await submitSimulation(db,created.simulation.id,multi);
 assert.equal(submitted.simulation.reviewStatus,"PENDING");
 const approved=await approveSimulation(db,created.simulation.id,admin);
 assert.equal(approved.simulation.questions.length,300);assert.equal(approved.simulation.published,true);
});
