const test=require("node:test"),assert=require("node:assert/strict"),{purge}=require("../src/services/PermanentTrashService");
const version=new Date("2026-12-24T12:00:00Z");
const admin={studentId:"owner",active:true,removedAt:null,roles:["ADMIN"],student:{status:"ACTIVE"}};
const request={confirmation:"EXCLUIR",trashedAt:version.toISOString()};
const testTx=tx=>({$transaction:async(fn,opt)=>{assert.equal(opt.isolationLevel,"Serializable");return fn({staffAccess:{findUnique:async()=>admin},...tx});}});
test("purge rejects nonadmin, protected target, invalid confirmation and stale trash versions",async()=>{
 for(const role of ["SALES","AFFILIATE","CONTENT"])await assert.rejects(()=>purge({}, {...admin,roles:[role]},"students","test",request),{status:403});
 await assert.rejects(()=>purge({},admin,"students","owner",request),{status:403});
 await assert.rejects(()=>purge({},admin,"students","test",{...request,confirmation:"excluir"}),{status:400});
 await assert.rejects(()=>purge({},admin,"unknown","test",request),{status:400});
 await assert.rejects(()=>purge(testTx({student:{findFirst:async()=>null}}),admin,"students","test",request),{status:404});
 await assert.rejects(()=>purge(testTx({student:{findFirst:async()=>({id:"test",deletedAt:new Date("2026-12-24T13:00:00Z")})}}),admin,"students","test",request),{status:409});
});
test("financial history and linked students block permanent deletion before any data modification",async()=>{
 const financial={student:{findFirst:async()=>({id:"test",deletedAt:version})},billingInvoice:{count:async()=>1},couponRedemption:{count:async()=>0}};
 await assert.rejects(()=>purge(testTx(financial),admin,"students","test",request),{status:409});
 const institution={student:{findFirst:async()=>({id:"test",deletedAt:version,institutionCode:"school",institutionProfile:{planStatus:"PROPOSED"}}),count:async()=>1},billingInvoice:{count:async()=>0},couponRedemption:{count:async()=>0},institutionMembershipRequest:{count:async()=>0}};
 await assert.rejects(()=>purge(testTx(institution),admin,"institutions","test",request),{status:409});
});
test("permanent student deletion is scoped to its own records and writes audit",async()=>{
 const calls=[],record=name=>({deleteMany:async ({where})=>{calls.push([name,where]);return {count:1}}});
 let audit;
 const tx={student:{...record("student"),findFirst:async({where})=>{assert.equal(where.role,"STUDENT");assert.equal(where.status,"DELETED");return {id:"test",deletedAt:version,planPaidCents:0};}},billingInvoice:{count:async()=>0},couponRedemption:{count:async()=>0},attemptAnswer:record("answers"),attempt:record("attempts"),supportTicket:record("tickets"),institutionMembershipRequest:record("memberships"),studentRemovalRequest:record("requests"),institutionExamRun:record("scheduled-runs"),staffAudit:{create:async({data})=>{audit=data}}};
 assert.deepEqual(await purge(testTx(tx),admin,"students","test",request),{deleted:true});
 assert.deepEqual(calls.find(([name])=>name==="answers")[1],{attempt:{is:{studentId:"test"}}});
 assert.deepEqual(calls.find(([name])=>name==="scheduled-runs")[1],{studentId:"test"});
 assert.equal(calls.at(-1)[1].id,"test");assert.equal(calls.at(-1)[1].status,"DELETED");assert.equal(audit.action,"PURGE_STUDENT");assert.equal(audit.targetId,"test");
});
test("route admin middleware protects purge requests",async()=>{
 const route=require("../src/routes/PermanentTrashRoute").stack.find(x=>x.route).route.stack[0].handle;
 for(const role of ["ADMIN","SALES","CONTENT","AFFILIATE"]){let next=false,status;route({staff:{active:true,roles:[role]}},{status:s=>{status=s;return {json(){}}}},()=>{next=true});assert.equal(next,role==="ADMIN");if(!next)assert.equal(status,403);}
});
test("institution with private exams or institutional submissions cannot be permanently purged",async()=>{
 const base={student:{findFirst:async()=>({id:"test",deletedAt:version,institutionCode:"school",institutionProfile:{planStatus:"PROPOSED"}}),count:async()=>0},billingInvoice:{count:async()=>0},couponRedemption:{count:async()=>0},institutionMembershipRequest:{count:async()=>0}};
 await assert.rejects(()=>purge(testTx({...base,simulation:{count:async({where})=>{assert.deepEqual(where,{ownerInstitutionId:"test"});return 1;}}}),admin,"institutions","test",request),{status:409});
 await assert.rejects(()=>purge(testTx({...base,simulation:{count:async()=>0},attempt:{count:async({where})=>{assert.deepEqual(where,{institutionId:"test"});return 1;}}}),admin,"institutions","test",request),{status:409});
});
test("institution without protected history purges only its own classes before deleting institution",async()=>{
 const calls=[],del=name=>({deleteMany:async({where})=>{calls.push([name,where]);return {count:2}}});
 let audit;
 const zero={count:async()=>0};
 const tx={student:{findFirst:async()=>({id:"test",deletedAt:version,institutionCode:"school",institutionProfile:{planStatus:"PROPOSED"}}),count:async()=>0,deleteMany:async({where})=>{calls.push(["student",where]);return {count:1}}},billingInvoice:zero,couponRedemption:zero,simulation:zero,attempt:zero,institutionMembershipRequest:{...zero,...del("membership")},supportTicket:del("tickets"),institutionRemovalRequest:del("requests"),institutionChangeRequest:del("changes"),institutionTeamMember:del("team"),institutionSimulation:del("links"),institutionClass:del("classes"),institutionProfile:del("profile"),enterpriseLead:{updateMany:async()=>({count:0})},staffAudit:{create:async({data})=>{audit=data}}};
 assert.deepEqual(await purge(testTx(tx),admin,"institutions","test",request),{deleted:true});
 assert.deepEqual(calls.find(([name])=>name==="classes")[1],{institutionId:"test"});
 assert.equal(calls.at(-1)[0],"student");
 assert.equal(audit.details.classes,2);
});