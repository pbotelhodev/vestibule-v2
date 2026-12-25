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
 const tx={student:{...record("student"),findFirst:async({where})=>{assert.equal(where.role,"STUDENT");assert.equal(where.status,"DELETED");return {id:"test",deletedAt:version,planPaidCents:0,email:"demo@example.invalid",accountScope:"SCHOOL:test-school"};}},billingInvoice:{count:async()=>0},couponRedemption:{count:async()=>0},attemptAnswer:record("answers"),attempt:record("attempts"),supportTicket:record("tickets"),institutionMembershipRequest:record("memberships"),studentRemovalRequest:record("requests"),institutionExamRun:record("scheduled-runs"),verifiedPhoneOwnership:record("phone-ownership"),phoneVerificationChallenge:record("phone-challenge"),staffAudit:{create:async({data})=>{audit=data}}};
 assert.deepEqual(await purge(testTx(tx),admin,"students","test",request),{deleted:true});
 assert.deepEqual(calls.find(([name])=>name==="answers")[1],{attempt:{is:{studentId:"test"}}});
 assert.deepEqual(calls.find(([name])=>name==="scheduled-runs")[1],{studentId:"test"});
 assert.deepEqual(calls.find(([name])=>name==="phone-ownership")[1],{ownerKind:"STUDENT",ownerId:{in:["test"]}});
 const challenges=calls.filter(([name])=>name==="phone-challenge").map(([,where])=>where);
 assert.deepEqual(challenges,[{bindingKind:"STUDENT",bindingId:{in:["test"]}},{bindingKind:"SIGNUP",bindingId:require("../src/services/PhoneVerificationService").signupBinding("demo@example.invalid","SCHOOL:test-school").id}]);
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
 const tx={student:{findFirst:async()=>({id:"test",deletedAt:version,institutionCode:"school",institutionProfile:{planStatus:"PROPOSED"}}),count:async()=>0,deleteMany:async({where})=>{calls.push(["student",where]);return {count:1}}},billingInvoice:zero,couponRedemption:zero,simulation:zero,attempt:zero,institutionMembershipRequest:{...zero,...del("membership")},supportTicket:del("tickets"),institutionRemovalRequest:del("requests"),institutionChangeRequest:del("changes"),institutionTeamMember:{...del("team"),findMany:async({where,select})=>{assert.deepEqual(where,{institutionId:"test"});assert.deepEqual(select,{id:true});return [{id:"member-a"},{id:"member-b"}];}},verifiedPhoneOwnership:del("phone-ownership"),phoneVerificationChallenge:del("phone-challenge"),institutionSimulation:del("links"),institutionClass:del("classes"),institutionProfile:del("profile"),enterpriseLead:{updateMany:async()=>({count:0})},staffAudit:{create:async({data})=>{audit=data}}};
 assert.deepEqual(await purge(testTx(tx),admin,"institutions","test",request),{deleted:true});
 assert.deepEqual(calls.find(([name])=>name==="classes")[1],{institutionId:"test"});
 assert.deepEqual(calls.find(([name])=>name==="phone-ownership")[1],{ownerKind:"INSTITUTION_MEMBER",ownerId:{in:["member-a","member-b"]}});
 assert.deepEqual(calls.find(([name])=>name==="phone-challenge")[1],{bindingKind:"INSTITUTION_MEMBER",bindingId:{in:["member-a","member-b"]}});
 assert.equal(calls.at(-1)[0],"student");
 assert.equal(audit.details.classes,2);
});
test("purging staff removes only staff phone ownership, preserving a real student account",async()=>{
 const calls=[],del=name=>({deleteMany:async({where})=>{calls.push([name,where]);return {count:1}}});
 const zero={count:async()=>0},update={updateMany:async()=>({count:0})};
 const target={studentId:"test",role:"SALES",roles:["SALES"],active:false,removedAt:version,student:{id:"test",email:"real@example.invalid",name:"Test",accountScope:"PERSONAL"}};
 const tx={staffAccess:{...del("staff"),findUnique:async({where})=>where.studentId==="owner"?admin:target},couponRedemption:zero,supportTicket:{...zero,...update},institutionChangeRequest:update,studentRemovalRequest:update,institutionRemovalRequest:update,staffSession:del("session"),verifiedPhoneOwnership:del("phone-ownership"),phoneVerificationChallenge:del("phone-challenge"),student:{deleteMany:async()=>{throw Error("Do not delete real student");}},staffAudit:{create:async()=>{}}};
 assert.deepEqual(await purge(testTx(tx),admin,"collaborators","test",request),{deleted:true});
 assert.deepEqual(calls.filter(([name])=>name.startsWith("phone")),[
 ["phone-ownership",{ownerKind:"STAFF",ownerId:{in:["test"]}}],
 ["phone-challenge",{bindingKind:"STAFF",bindingId:{in:["test"]}}]
 ]);
});
test("purging an internal backing identity also clears its student-bound proofs without touching another account",async()=>{
 const calls=[],del=name=>({deleteMany:async({where})=>{calls.push([name,where]);return {count:1}}});
 const zero={count:async()=>0},update={updateMany:async()=>({count:0})};
 const target={studentId:"test",role:"SALES",roles:["SALES"],active:false,removedAt:version,student:{id:"test",email:"staff@staff.vestibule.invalid",name:"Test",accountScope:"NON_STUDENT"}};
 const tx={staffAccess:{...del("staff"),findUnique:async({where})=>where.studentId==="owner"?admin:target},couponRedemption:zero,supportTicket:{...zero,...update},institutionChangeRequest:update,studentRemovalRequest:{...zero,...update},institutionRemovalRequest:update,staffSession:del("session"),verifiedPhoneOwnership:del("phone-ownership"),phoneVerificationChallenge:del("phone-challenge"),attempt:zero,institutionMembershipRequest:zero,billingInvoice:zero,student:del("student"),staffAudit:{create:async()=>{}}};
 assert.deepEqual(await purge(testTx(tx),admin,"collaborators","test",request),{deleted:true});
 assert.deepEqual(calls.filter(([name])=>name==="phone-ownership").map(([,where])=>where),[{ownerKind:"STAFF",ownerId:{in:["test"]}},{ownerKind:"STUDENT",ownerId:{in:["test"]}}]);
});
