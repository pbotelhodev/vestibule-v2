const {test}=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/StaffManagementService");
const student={id:"real-student",role:"STUDENT",status:"ACTIVE",deletedAt:null};
function fixture(overrides={}){
  const prev={studentId:"staff",student:{email:"staff@staff.vestibule.invalid"},role:"AFFILIATE",roles:["AFFILIATE"],active:true,username:"agent",passwordHash:"test-hash",promoCode:"AGENT10",commissionBps:1000,removedAt:null,linkedStudentId:null,...overrides.prev};
  const state={updates:[],audits:[],revoked:0};
  const tx={
    staffAccess:{
      findUnique:async({where})=>where.studentId==="staff"?prev:where.studentId===student.id?overrides.direct||null:where.linkedStudentId===student.id?overrides.owner||null:null,
      update:async({where,data,select})=>{assert.deepEqual(where,{studentId:"staff"});assert.equal(select.passwordHash,undefined);assert.equal(select.linkedStudentId,true);state.updates.push(data);const {passwordHash,...rest}=prev;return {...rest,...data};}
    },
    student:{findFirst:async({where})=>{assert.equal(where.email,"real@example.invalid");assert.equal(where.accountScope,"PERSONAL");return Object.hasOwn(overrides,"target")?overrides.target:student;}},
    staffSession:{deleteMany:async()=>{state.revoked++;}},
    staffAudit:{create:async({data})=>state.audits.push(data)}
  };
  return {state,db:{$transaction:async(fn,opts)=>{assert.equal(opts.isolationLevel,"Serializable");return fn(tx);}}};
}

test("email links real student without changing login, roles, coupon, sessions or password",async()=>{
  const {db,state}=fixture();
  const r=await service.updateCollaborator(db,"admin","staff",{studentEmail:" REAL@EXAMPLE.INVALID "});
  assert.deepEqual(state.updates,[{linkedStudentId:student.id}]);
  assert.equal(r.studentId,"staff");assert.equal(r.promoCode,"AGENT10");assert.equal(r.username,"agent");
  assert.equal(state.revoked,0);assert.equal(r.passwordHash,undefined);
  assert.equal(state.audits[0].details.before.linkedStudentId,null);
  assert.equal(state.audits[0].details.after.linkedStudentId,student.id);
});
test("unlink independent student safely; existing direct identity cannot be switched or removed",async()=>{
  const {db,state}=fixture({prev:{linkedStudentId:student.id}});
  await service.updateCollaborator(db,"admin","staff",{studentEmail:null});
  assert.deepEqual(state.updates,[{linkedStudentId:null}]);assert.equal(state.revoked,0);
  const legacy=fixture({prev:{student:{email:"real@example.invalid",passwordHash:"student-test-hash"}}});
  await service.updateCollaborator(legacy.db,"admin","staff",{studentEmail:"real@example.invalid"});
  assert.deepEqual(legacy.state.updates,[{}]);
  const oldNoCredential=fixture({prev:{student:{email:"original@example.invalid",passwordHash:null,googleId:null}}});
  await service.updateCollaborator(oldNoCredential.db,"admin","staff",{studentEmail:"real@example.invalid"});
  assert.deepEqual(oldNoCredential.state.updates,[{linkedStudentId:student.id}]);
  for(const value of [null,"another@example.invalid"])await assert.rejects(service.updateCollaborator(legacy.db,"admin","staff",{studentEmail:value}),{status:409});
});
test("invalid emails, unknown/inactive/non-student/deleted targets and duplicate owners rejected",async()=>{
  for(const value of ["not-an-email",false,"a@staff.vestibule.invalid"])await assert.rejects(service.updateCollaborator(fixture().db,"admin","staff",{studentEmail:value}),{status:400});
  const cases=[
    [{target:null},404],[{target:{...student,status:"SUSPENDED"}},409],
    [{target:{...student,role:"INSTITUTION"}},409],[{target:{...student,deletedAt:new Date()}},409],
    [{target:{...student,id:"admin"}},409],[{direct:{studentId:student.id,removedAt:null}},409],
    [{direct:{studentId:student.id,removedAt:new Date()}},409],[{owner:{studentId:"other",removedAt:null}},409],
    [{owner:{studentId:"other",removedAt:new Date()}},409],[{prev:{role:"ADMIN"}},403]
  ];
  for(const [m,status] of cases){const {db,state}=fixture(m);await assert.rejects(service.updateCollaborator(db,"admin","staff",{studentEmail:"real@example.invalid"}),{status});assert.equal(state.updates.length,0);}
});
test("grant refuses an existing student already linked to another collaborator",async()=>{
  const db={$transaction:async fn=>fn({student:{findFirst:async()=>student},staffAccess:{findUnique:async({where})=>where.linkedStudentId===student.id?{studentId:"other",removedAt:null}:null}})};
  await assert.rejects(service.grantCollaborator(db,"admin",{email:"real@example.invalid",role:"SALES",username:"newagent",password:"test-secure-password"}),{status:409});
});
