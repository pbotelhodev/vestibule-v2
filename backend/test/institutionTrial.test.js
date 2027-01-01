const test=require("node:test"),assert=require("node:assert/strict"),{once}=require("node:events");
const {grantTrial,selectTrialModules}=require("../src/services/InstitutionTrialService");
const {trialInfo,activeInstitutionAccess,activeInstitutionContract,effectiveInstitutionModules,TRIAL_MODULES,institutionSimulationPolicy}=require("../src/services/institutionContract");
const {publicContract,permissionsFor}=require("../src/services/InstitutionPortalAuthService");
const {billingProjection}=require("../src/services/institutionBilling");
const now=new Date("2027-01-01T12:00:00Z"),end=new Date(+now+7*86400000);
const admin={studentId:"root",role:"ADMIN",active:true};
const member={id:"master",institutionId:"school",role:"ADMIN",active:true,email:"fake@example.invalid",passwordHash:"hash"};
function fixture(profile=null){
 let current=profile;const audits=[];
 const school={id:"school",status:"ACTIVE",role:"INSTITUTION",institutionCode:"test-school",deletedAt:null};
 const db={$transaction:async fn=>fn(db),
  student:{findFirst:async q=>q.where.id==="school"?school:null,findMany:async()=>[{id:"school"}]},
  institutionTeamMember:{findFirst:async q=>q.where.institutionId===member.institutionId&&q.where.id===member.id?member:null},
  institutionProfile:{findUnique:async q=>q.where.institutionId==="school"?current:null,upsert:async q=>current=current?{...current,...q.update}:{...q.create},update:async q=>current={...current,...q.data}},
  staffAudit:{create:async q=>audits.push(q.data)},
  institutionMembershipRequest:{findMany:async()=>[{institutionId:"school"}]}
 };
 return {db,audits,get:()=>current};
}
test("grant one-time ADMIN, validates durations and paid contract, preserves unrelated data and billing",async()=>{
 const f=fixture({planStatus:"PROPOSED",moduleIds:["redacao"],pricePerStudentCents:1500});
 for(const durationDays of [0,366,7.5,"7",null])await assert.rejects(()=>grantTrial(f.db,admin,"school",{durationDays},now),{status:400});
 await assert.rejects(()=>grantTrial(f.db,{...admin,role:"SALES"},"school",{durationDays:7},now),{status:403});
 await assert.rejects(()=>grantTrial(f.db,admin,"other",{durationDays:7},now),{status:404});
 const paid={planStatus:"ACTIVE",planStartsAt:now,planEndsAt:end,moduleIds:["redacao"]};
 await assert.rejects(()=>grantTrial(fixture(paid).db,admin,"school",{durationDays:7},now),{status:409});
 const result=await grantTrial(f.db,admin,"school",{durationDays:7},now);
 assert.equal(result.trial.status,"ACTIVE");assert.equal(result.trial.remainingDays,7);assert.equal(+result.trial.endsAt,+end);
 assert.equal(f.get().planStatus,"PROPOSED");assert.deepEqual(f.get().moduleIds,["redacao"]);
 assert.equal(billingProjection(f.get(),10,now).monthlyCents,null);
 assert.equal(f.audits[0].action,"INSTITUTION_TRIAL_GRANTED");
 await assert.rejects(()=>grantTrial(f.db,admin,"school",{durationDays:30},now),{status:409});
 await assert.rejects(()=>grantTrial(f.db,admin,"school",{durationDays:30},end),{status:409});
});
test("effective modules and permissions in active trial, exact end boundary, paid plan remains independent",async()=>{
 const profile={institutionId:"school",trialStartsAt:now,trialEndsAt:end,moduleIds:[],planStatus:"NOT_CONFIGURED"};
 const contract=publicContract(profile,now);
 assert.deepEqual(contract.moduleIds,TRIAL_MODULES);assert.ok(!contract.moduleIds.includes("redacao_ia"));
 assert.equal(activeInstitutionContract(profile,now),false);assert.equal(activeInstitutionAccess(profile,now),true);
 const permissions=permissionsFor({...member,subjects:[]},contract);
 assert.ok(permissions.canUseAdvancedReports&&permissions.canManageSimulations&&permissions.canUseQuestionBank&&permissions.canReviewEssays&&permissions.canEnrollStudents);
 assert.equal(activeInstitutionAccess(profile,end),false);assert.equal(trialInfo(profile,end).status,"EXPIRED");
 assert.equal(publicContract(profile,end).active,false);
 const student={id:"s",role:"STUDENT",status:"ACTIVE",studentType:"INSTITUTIONAL",institutionCode:"test-school",planActive:"FREE"};
 const f=fixture(profile);
 assert.equal((await institutionSimulationPolicy(f.db,student,now)).mode,"BOTH");assert.equal((await institutionSimulationPolicy(f.db,student,end)).mode,"PERSONAL");
 const paid={...profile,planStatus:"ACTIVE",planStartsAt:now,planEndsAt:new Date(+end+86400000),moduleIds:["redacao"]};
 assert.equal(activeInstitutionAccess(paid,end),true);assert.deepEqual(effectiveInstitutionModules(paid,end),["redacao"]);
});
test("school ADMIN can request only allowed modules after expiry once, without activating contract",async()=>{
 const f=fixture({planStatus:"NOT_CONFIGURED",moduleIds:[],trialStartsAt:now,trialEndsAt:end});
 await assert.rejects(()=>selectTrialModules(f.db,member,{moduleIds:["redacao"]},now),{status:409});
 await assert.rejects(()=>selectTrialModules(f.db,{...member,role:"MANAGER"},{moduleIds:["redacao"]},end),{status:403});
 for(const moduleIds of [[],["redacao_ia"],["simulados_proprios"],["redacao","redacao"]])await assert.rejects(()=>selectTrialModules(f.db,member,{moduleIds},end),{status:400});
 const r=await selectTrialModules(f.db,member,{moduleIds:["simulados","simulados_proprios","redacao"]},end);
 assert.equal(r.trial.status,"EXPIRED");assert.equal(+r.trial.requestedAt,+end);assert.deepEqual(r.trial.selectedModuleIds,["simulados","redacao","simulados_proprios"]);
 assert.deepEqual(f.get().moduleIds,[]);assert.equal(activeInstitutionAccess(f.get(),end),false);assert.equal(f.audits.length,1);
 await assert.rejects(()=>selectTrialModules(f.db,member,{moduleIds:["redacao"]},end),{status:409});
});
test("Staff and institution actual trial route handlers with isolated HTTP fixture",async()=>{
 const express=require("express"),app=express();app.use(express.json());
 const f=fixture();const dbPath=require.resolve("../src/db/prisma");const previous=require.cache[dbPath];
 require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:f.db};
 try{
  app.use((req,res,next)=>{req.staff={...admin,role:req.get("x-role")||"ADMIN"};req.member=member;req.institution={id:"school",status:"ACTIVE"};next();});
  app.use("/api/staff",require("../src/routes/StaffInstitutionRoute"));app.use("/api/institution",require("../src/routes/InstitutionAccountRoute"));
  const server=app.listen(0,"127.0.0.1");await once(server,"listening");
  try{
   const base="http://127.0.0.1:"+server.address().port;
   const call=(path,body,method="PATCH",role="ADMIN")=>fetch(base+path,{method,headers:{"content-type":"application/json","x-role":role},body:JSON.stringify(body)});
   const path="/api/staff/institutions/school/trial";
   assert.equal((await call(path,{durationDays:7},"PATCH","SALES")).status,403);
   const r=await call(path,{durationDays:14});assert.equal(r.status,200);assert.equal((await r.json()).trial.status,"ACTIVE");
   assert.equal((await call(path,{durationDays:14})).status,409);
   assert.equal((await call("/api/institution/trial/selection",{moduleIds:["redacao"]},"POST")).status,409);
   f.get().trialStartsAt=new Date(Date.now()-2*86400000);f.get().trialEndsAt=new Date(Date.now()-86400000);
   const selection=await call("/api/institution/trial/selection",{moduleIds:["redacao"]},"POST");assert.equal(selection.status,201);assert.deepEqual((await selection.json()).trial.selectedModuleIds,["redacao"]);
  }finally{server.closeAllConnections();server.close();}
 }finally{if(previous)require.cache[dbPath]=previous;else delete require.cache[dbPath];}
});