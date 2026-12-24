const test=require("node:test");
const assert=require("node:assert/strict");
const {normalizeSimulation,createSimulation,updateSimulation,listSimulations}=require("../src/services/StaffSimulationService");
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
function fakeDb(attempts=0,questions=null){
 const calls=[];
 const previous={id:"sim",title:"Original",published:false,_count:{attempts,questions:questions?.length??1},questions:questions??normalizeSimulation(fixture()).questions};
 let current=previous;
 const tx={
  $queryRaw:async()=>{calls.push("lock");},
  simulation:{
    findUnique:async()=>current,
    create:async({data})=>{calls.push("create");assert.match(data.publicId,/^[a-f0-9-]{36}$/);assert.equal(data.questions.create[0].alternatives.create[0].isCorrect,true);return {...data,id:"new",_count:{questions:1,attempts:0}};},
    update:async({data})=>{calls.push("update");current={...current,...data};return current;},
  },
  alternative:{deleteMany:async()=>calls.push("delete-alternatives")},
  question:{deleteMany:async()=>calls.push("delete-questions")},
  staffAudit:{create:async({data})=>{calls.push("audit");assert.equal(data.actorStudentId,"staff");assert.equal(data.targetType,"Simulation");}},
 };
 return {calls,$transaction:async (fn)=>fn(tx)};
}
test("creation includes nested content and audit in the same transaction",async()=>{
 const db=fakeDb();const {simulation}=await createSimulation(db,fixture(),"staff");assert.equal(simulation.id,"new");assert.deepEqual(db.calls,["create","audit"]);
});
test("attempted simulations reject substantive changes before deletes but allow safe metadata",async()=>{
 const db=fakeDb(1);
 for(const patch of [{questions:fixture().questions},{subject:"GERAL"},{requiredPlan:"FREE"},{timePerQuestionsSecond:120}]){
   await assert.rejects(()=>updateSimulation(db,"sim",patch,"staff"),{statusCode:409});
 }
 assert.equal(db.calls.includes("delete-questions"),false);
 db.calls.length=0;
 const result=await updateSimulation(db,"sim",{title:"Revisão",description:null,published:true},"staff");assert.equal(result.simulation.title,"Revisão");assert.deepEqual(db.calls,["lock","update","audit"]);
});
test("draft modification replaces nested questions only before attempts and audits; empty draft cannot publish",async()=>{
 const db=fakeDb();await updateSimulation(db,"sim",{questions:fixture().questions},"staff");assert.deepEqual(db.calls,["lock","delete-alternatives","delete-questions","update","audit"]);
 const empty=fakeDb(0,[]);await assert.rejects(()=>updateSimulation(empty,"sim",{published:true},"staff"),{statusCode:400});assert.deepEqual(empty.calls,["lock"]);
});
test("pagination rejects arbitrary query shapes and returns only required list fields",async()=>{
 for(const query of [{page:"-1"},{pageSize:"101"},{page:"1.5"},{query:["a"]}])await assert.rejects(()=>listSimulations({},query),{statusCode:400});
 const db={simulation:{findMany:async options=>{assert.equal(options.skip,5);assert.equal(options.take,5);assert.equal(options.select._count.select.attempts,true);assert.equal(options.where.OR[0].title.contains,"teste");return [{id:"a"}]},count:async()=>6},$transaction:async ops=>Promise.all(ops)};
 assert.deepEqual(await listSimulations(db,{query:"teste",page:"2",pageSize:"5"}),{items:[{id:"a"}],total:6,page:2,pageSize:5});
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
 assert.equal(router.stack.slice(1).length,4);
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
