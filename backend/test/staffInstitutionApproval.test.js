const test=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/StaffInstitutionApprovalService");
const roles=(id,role,extra={})=>({studentId:id,role,roles:[role],active:true,removedAt:null,student:{id,role:"STUDENT",status:"ACTIVE"},...extra});
const admin=roles("reviewer","ADMIN"),sales=roles("requester","SALES",{roles:["SALES","CONTENT"]}),content=roles("creator","CONTENT");
test("all institution actions have strict fields and scoped identifiers",()=>{
 const examples=[
 ["CREATE_INSTITUTION",{payload:{name:"Test school",email:"school@example.invalid"}}],
 ["UPDATE_INSTITUTION",{institutionId:"inst",payload:{name:"New name"}}],
 ["UPDATE_PROFILE",{institutionId:"inst",payload:{moduleIds:["simulados"]}}],
 ["CREATE_TEAM",{institutionId:"inst",payload:{name:"Teacher",role:"TEACHER"}}],
 ["UPDATE_TEAM",{institutionId:"inst",resourceId:"teacher",payload:{active:false}}],
 ["ASSIGN_SIMULATION",{institutionId:"inst",payload:{simulationId:"sim"}}],
 ["UNASSIGN_SIMULATION",{institutionId:"inst",resourceId:"sim",payload:{}}],
 ["UPDATE_LEAD",{resourceId:"lead",payload:{status:"CONTACTED"}}],
 ["CONVERT_LEAD",{resourceId:"lead",payload:{name:"School",moduleIds:["simulados"],billingCycle:"annual",seatLimit:50}}],
 ["ARCHIVE_LEAD",{resourceId:"lead",payload:{}}]
 ];
 for(const [action,envelope] of examples)assert.equal(svc.normalizeEnvelope(action,envelope).action,action);
 assert.equal(svc.normalizeEnvelope("ASSIGN_SIMULATION",{institutionId:"inst",payload:{simulationId:"sim"}}).resourceId,"sim");
 for(const [action,envelope] of [
 ["CREATE_INSTITUTION",{institutionId:"inst",payload:{name:"x"}}],
 ["UPDATE_INSTITUTION",{institutionId:"inst",payload:{passwordHash:"bad"}}],
 ["CREATE_TEAM",{institutionId:"inst",payload:{name:"x",password:"bad"}}],
 ["UPDATE_PROFILE",{institutionId:"inst",payload:{moduleIds:[{}]}}],
 ["UPDATE_TEAM",{institutionId:"inst",payload:{active:false}}],
 ["ASSIGN_SIMULATION",{institutionId:"inst",resourceId:"other",payload:{simulationId:"sim"}}],
 ["UNASSIGN_SIMULATION",{institutionId:"inst",resourceId:"sim",payload:{unexpected:true}}],
 ["UPDATE_LEAD",{institutionId:"inst",resourceId:"lead",payload:{status:"CLOSED"}}]
 ])assert.throws(()=>svc.normalizeEnvelope(action,envelope),{status:400});
});
test("service guards deny noncommercial submission and nonadministrator approval/rejection",async()=>{
 await assert.rejects(()=>svc.queueInstitutionChange({},content,"CREATE_INSTITUTION",{payload:{name:"x"}}),{status:403});
 await assert.rejects(()=>svc.queueInstitutionChange({},admin,"CREATE_INSTITUTION",{payload:{name:"x"}}),{status:403});
 await assert.rejects(()=>svc.approveInstitutionChange({},sales,"request"),{status:403});
 await assert.rejects(()=>svc.rejectInstitutionChange({},sales,"request",{reason:"x"}),{status:403});
 await assert.rejects(()=>svc.rejectInstitutionChange({},admin,"request",{reason:"  "}),{status:400});
 await assert.rejects(()=>svc.rejectInstitutionChange({},admin,"request",{reason:"x".repeat(501)}),{status:400});
 await assert.rejects(()=>svc.listInstitutionChanges({},content,{}),{status:403});
});

function fakeDb(){
 let state={schools:[],requests:[],audits:[],profiles:[]},saved=null,serial=0;
 const actors=new Map([admin,sales].map(x=>[x.studentId,x]));
 const clone=x=>x==null?null:structuredClone(x);
 const tx={
  $executeRawUnsafe:async sql=>{
    if(sql.startsWith("SAVEPOINT"))saved=clone(state);
    else if(sql.startsWith("ROLLBACK TO")){assert.ok(saved);state=clone(saved);}
    else if(sql.startsWith("RELEASE"))saved=null;
    else throw Error("Unexpected SQL");
  },
  $queryRaw:async()=>[],
  staffAccess:{findUnique:async({where})=>clone(actors.get(where.studentId))},
  student:{
   findFirst:async({where})=>clone(state.schools.find(s=>where.id?s.id===where.id:s.institutionCode===where.institutionCode?.equals)),
   findUnique:async({where})=>clone(state.schools.find(s=>s.id===where.id)),
   create:async({data})=>{const row={...data,id:"inst-"+(++serial),updatedAt:new Date(),createdAt:new Date()};state.schools.push(row);return clone(row)},
   update:async({where,data})=>{const row=state.schools.find(s=>s.id===where.id);Object.assign(row,data,{updatedAt:new Date(+row.updatedAt+1000)});return clone(row)},
   findMany:async({where})=>[...state.schools,...[admin,sales].map(staff=>({id:staff.studentId,name:staff.studentId}))].filter(row=>where.id.in.includes(row.id)).map(row=>({id:row.id,name:row.name}))
  },
  institutionProfile:{create:async({data})=>{state.profiles.push(clone(data));return clone(data)},findUnique:async({where})=>clone(state.profiles.find(x=>x.institutionId===where.institutionId)),upsert:async({where,create,update})=>{let row=state.profiles.find(x=>x.institutionId===where.institutionId);if(row)Object.assign(row,update);else{row=create;state.profiles.push(clone(row))}return clone(row)}},
  institutionChangeRequest:{
   findFirst:async({where})=>clone(state.requests.find(row=>row.status===where.status&&row.action===where.action&&row.institutionId===where.institutionId&&row.resourceId===where.resourceId&&
     (where.payload.path?row.payload.email===where.payload.equals:JSON.stringify(row.payload)===JSON.stringify(where.payload.equals)))),
   create:async({data})=>{const row={before:null,result:null,reason:null,reviewedAt:null,reviewedBy:null,...data,id:"request-"+(++serial),createdAt:new Date(),updatedAt:new Date()};state.requests.push(row);return clone(row)},
   findUnique:async({where})=>clone(state.requests.find(row=>row.id===where.id)),
   update:async({where,data})=>{const row=state.requests.find(row=>row.id===where.id);Object.assign(row,data);return clone(row)}
  },
  staffAudit:{create:async({data})=>{state.audits.push(clone(data));}}
 };
 return {$transaction:async fn=>fn(tx),state:()=>state,actors};
}
test("queue preflight leaves only approval request/audit, generated institution code applies exactly once",async()=>{
 const db=fakeDb(),payload={name:"Test School",email:"school@example.invalid"};
 const {request}=await svc.queueInstitutionChange(db,sales,"CREATE_INSTITUTION",{payload});
 assert.equal(request.status,"PENDING");assert.ok(request.payload.institutionCode);
 assert.equal(db.state().schools.length,0);
 assert.deepEqual(db.state().audits.map(row=>row.action),["INSTITUTION_CHANGE_REQUEST_SUBMITTED"]);
 await assert.rejects(()=>svc.queueInstitutionChange(db,sales,"CREATE_INSTITUTION",{payload}),{status:409});
 const {request:approved,temporaryPassword,temporaryPasswordExpiresAt}=await svc.approveInstitutionChange(db,admin,request.id); assert.match(temporaryPassword,/^[A-Za-z0-9_-]{32}$/); assert.ok(+new Date(temporaryPasswordExpiresAt)>Date.now()); assert.equal(approved.result?.item?.temporaryPassword,undefined); assert.equal(JSON.stringify(db.state()).includes(temporaryPassword),false); assert.equal(JSON.stringify(approved).includes(temporaryPassword),false);
 assert.equal(approved.status,"APPROVED");assert.equal(approved.reviewedBy,admin.studentId);assert.equal(approved.institutionId,db.state().schools[0].id);assert.equal(db.state().schools[0].institutionCode,request.payload.institutionCode);
 assert.deepEqual(db.state().audits.map(row=>row.action),["INSTITUTION_CHANGE_REQUEST_SUBMITTED","CREATE_INSTITUTION","INSTITUTION_CHANGE_REQUEST_APPROVED"]);
 assert.equal(db.state().audits[1].actorStudentId,sales.studentId);
 assert.equal(db.state().audits[2].actorStudentId,admin.studentId);
 await assert.rejects(()=>svc.approveInstitutionChange(db,admin,request.id),{status:409});
 assert.equal(db.state().schools.length,1);
});
test("changed snapshots and revoked commercial permission cannot be applied; administrator can reject",async()=>{
 const db=fakeDb();
 const created=await svc.queueInstitutionChange(db,sales,"CREATE_INSTITUTION",{payload:{name:"Original",email:"school@example.invalid"}});
 const approved=await svc.approveInstitutionChange(db,admin,created.request.id),id=approved.request.institutionId;
 const update=await svc.queueInstitutionChange(db,sales,"UPDATE_INSTITUTION",{institutionId:id,payload:{name:"Proposed"}});
 assert.equal(db.state().schools[0].name,"Original");
 db.state().schools[0].name="Changed by administrator";db.state().schools[0].updatedAt=new Date(+db.state().schools[0].updatedAt+1000);
 await assert.rejects(()=>svc.approveInstitutionChange(db,admin,update.request.id),{status:409});
 assert.equal(db.state().schools[0].name,"Changed by administrator");
 const rejected=await svc.rejectInstitutionChange(db,admin,update.request.id,{reason:"  Already changed  "});assert.equal(rejected.request.status,"REJECTED");assert.equal(rejected.request.reason,"Already changed");
 const second=await svc.queueInstitutionChange(db,sales,"UPDATE_INSTITUTION",{institutionId:id,payload:{name:"Still proposed"}});
 db.actors.set(sales.studentId,{...sales,roles:["CONTENT"]});
 await assert.rejects(()=>svc.approveInstitutionChange(db,admin,second.request.id),{status:403});
 assert.equal(db.state().schools[0].name,"Changed by administrator");
});
test("approval router declares admin-only decisions and commercial/admin reads",async()=>{
 const router=require("../src/routes/StaffInstitutionApprovalRoute");
 for(const layer of router.stack.filter(layer=>layer.route)){
   const decision=layer.route.path.endsWith("/approve")||layer.route.path.endsWith("/reject")||layer.route.path.endsWith("/approved-addenda");
   const gate=layer.route.stack[0].handle;
   for(const actor of [admin,sales,content]){
      let passed=false,status=200;
      await gate({staff:actor},{status(code){status=code;return this},json(){return this}},()=>{passed=true});
      const allowed=actor===admin||(!decision&&actor===sales);
      assert.equal(passed,allowed,layer.route.path);
      assert.equal(status,allowed?200:403);
   }
 }
});

test("approved addenda history is admin-only, filters by action and outcome, preserves stored actor names",async()=>{
 await assert.rejects(()=>svc.listApprovedAddenda({},sales,{}),{status:403});
 await assert.rejects(()=>svc.listApprovedAddenda({},content,{}),{status:403});
 const row={id:"addendum",action:"CONTRACT_ADDENDUM",status:"APPROVED",institutionId:"school",requestedBy:"manager",reviewedBy:"reviewer",before:{institution:{name:"Historic school"},requester:{name:"Historic manager"}},result:{reviewer:{name:"Historic approver"},profile:{pricePerStudentCents:1590}}};
 const tx={institutionChangeRequest:{findMany:async({where,orderBy})=>{assert.equal(where.action,"CONTRACT_ADDENDUM");assert.equal(where.status,"APPROVED");assert.equal(orderBy[0].reviewedAt,"desc");return [row]},count:async({where})=>{assert.equal(where.status,"APPROVED");return 1}},student:{findMany:async()=>[{id:"school",name:"Renamed school"},{id:"reviewer",name:"Renamed approver"}]}};
 const result=await svc.listApprovedAddenda({$transaction:async fn=>fn(tx)},admin,{status:"PENDING"});
 assert.equal(result.total,1);assert.equal(result.items[0].institutionName,"Historic school");assert.equal(result.items[0].requesterName,"Historic manager");assert.equal(result.items[0].reviewerName,"Historic approver");
});

test("ADMIN can add trial when approving a queued institution, SALES cannot inject trial",async()=>{
 const db=fakeDb(),payload={name:"Trial School",email:"trial@example.invalid"};
 await assert.rejects(()=>svc.queueInstitutionChange(db,sales,"CREATE_INSTITUTION",{payload:{...payload,trialDurationDays:7}}),{status:400});
 const {request}=await svc.queueInstitutionChange(db,sales,"CREATE_INSTITUTION",{payload});
 for(const invalid of [0,366,"7",null])await assert.rejects(()=>svc.approveInstitutionChange(db,admin,request.id,{trialDurationDays:invalid}),{status:400});
 await assert.rejects(()=>svc.approveInstitutionChange(db,sales,request.id,{trialDurationDays:7}),{status:403});
 assert.equal(db.state().schools.length,0);
 const result=await svc.approveInstitutionChange(db,admin,request.id,{trialDurationDays:30});
 assert.equal(result.request.status,"APPROVED");assert.equal(result.request.result.item.trial.status,"ACTIVE");
 assert.equal(+new Date(db.state().profiles[0].trialEndsAt)-+new Date(db.state().profiles[0].trialStartsAt),30*86400000);
 assert.equal(db.state().audits.find(a=>a.action==="INSTITUTION_TRIAL_GRANTED").actorStudentId,admin.studentId);
 assert.ok(result.temporaryPassword);assert.ok(!JSON.stringify(db.state()).includes(result.temporaryPassword));
 await assert.rejects(()=>svc.approveInstitutionChange(db,admin,request.id,{trialDurationDays:30}),{status:409});
});
