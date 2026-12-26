const {test}=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt");
const service=require("../src/services/StudentEmailTokenService");
const {createHash}=require("node:crypto");
const hash=s=>createHash("sha256").update(s).digest("hex");
function fixture(){
 const passwordHash=bcrypt.hashSync("Original123",4),email="test@example.invalid";
 const personal={id:"person",email,passwordHash,accountScope:"PERSONAL",role:"STUDENT",status:"ACTIVE",deletedAt:null,studentType:"INDIVIDUAL",emailVerifiedAt:null};
 const school={id:"other",email,passwordHash,accountScope:"SCHOOL:school",role:"STUDENT",status:"ACTIVE",deletedAt:null,studentType:"INSTITUTIONAL",institutionCode:"schoolcode",emailVerifiedAt:null};
 const people=[personal,school],rows=[],messages=[],removed=[];
 const matches=(where,row)=>Object.entries(where).every(([key,value])=>key==="expiresAt"?row.expiresAt>value.gt:key==="passwordHash"&&typeof value==="object"?!!row.passwordHash:key==="email"&&typeof value==="object"?row.email===value.equals:key==="OR"?value.some(condition=>matches(condition,row)):key==="NOT"?!row.email?.endsWith(value.email.endsWith):key==="staffAccess"?row.staffAccess==null:row[key]===value);
 const db={
  $transaction:async fn=>fn(db),student:{findMany:async()=>[{id:"school",name:"School",status:"ACTIVE",deletedAt:null,institutionCode:"schoolcode"}],findFirst:async({where})=>people.find(p=>matches(where,p))||null,updateMany:async({where,data})=>{const p=people.find(p=>matches(where,p));if(!p)return {count:0};Object.assign(p,data);return {count:1};}},
  institutionMembershipRequest:{findFirst:async({where})=>where.studentId===school.id&&where.institutionId==="school"&&where.status==="APPROVED"?{id:"membership"}:null},
  studentEmailToken:{findUnique:async({where})=>rows.find(r=>where.tokenHash?r.tokenHash===where.tokenHash:r.studentId===where.studentId_purpose.studentId&&r.purpose===where.studentId_purpose.purpose)||null,
   upsert:async({where,create,update})=>{let row=rows.find(r=>r.studentId===where.studentId_purpose.studentId&&r.purpose===where.studentId_purpose.purpose);if(!row){row={id:"token-"+rows.length,...create};rows.push(row)}else Object.assign(row,update);row.updatedAt=new Date();return row;},
   updateMany:async({where,data})=>{const matchesRows=rows.filter(r=>matches(where,r));matchesRows.forEach(r=>Object.assign(r,data));return {count:matchesRows.length};}},
  studentSession:{deleteMany:async({where})=>removed.push(["session",where.studentId])},studentLoginGrant:{deleteMany:async({where})=>removed.push(["grant",where.studentId])},emailChangeRequest:{deleteMany:async({where})=>removed.push(["emailChange",where.studentId])}
 };
 const mailer=async msg=>messages.push(msg);
 return {db,personal,school,rows,messages,removed,mailer};
}
test("personal password reset sends hashed single-use proof, isolates same email school account, revokes sessions",async()=>{
 const f=fixture();
 assert.deepEqual(await service.requestReset(f.db,null,{email:f.personal.email},f.mailer),{accepted:true});
 assert.deepEqual(await service.requestReset(f.db,null,{email:"missing@example.invalid"},f.mailer),{accepted:true});
 assert.equal(f.messages.length,1);assert.equal(f.messages[0].code,null);assert.equal(f.rows[0].tokenHash,hash(f.messages[0].token));
 await service.requestReset(f.db,null,{email:f.personal.email},f.mailer);assert.equal(f.messages.length,1);
 const input={token:f.messages[0].token,newPassword:"Changed1234",confirmPassword:"Changed1234"};
 await assert.rejects(service.confirmReset(f.db,"schoolcode",input),/inválido/);
 await service.confirmReset(f.db,null,input);
 assert.ok(await bcrypt.compare("Changed1234",f.personal.passwordHash));assert.ok(await bcrypt.compare("Original123",f.school.passwordHash));
 assert.ok(f.personal.emailVerifiedAt);assert.deepEqual(f.removed,[["session","person"],["grant","person"],["emailChange","person"]]);
 await assert.rejects(service.confirmReset(f.db,null,input),/inválido/);
});
test("school reset requires exact active school realm; verification cannot reset password",async()=>{
 const f=fixture();await service.requestReset(f.db,"schoolcode",{email:f.school.email},f.mailer);
 assert.equal(f.messages[0].code,"schoolcode");
 await assert.rejects(service.confirmReset(f.db,null,{token:f.messages[0].token,newPassword:"Changed1234",confirmPassword:"Changed1234"}),/inválido/);
 await service.confirmReset(f.db,"schoolcode",{token:f.messages[0].token,newPassword:"Changed1234",confirmPassword:"Changed1234"});
 assert.ok(await bcrypt.compare("Original123",f.personal.passwordHash));assert.ok(await bcrypt.compare("Changed1234",f.school.passwordHash));
 await service.requestVerification(f.db,f.personal,null,f.mailer);
 const token=f.messages[1].token;await assert.rejects(service.confirmReset(f.db,null,{token,newPassword:"Changed1234",confirmPassword:"Changed1234"}),/inválido/);
 await service.confirmVerification(f.db,null,{token});assert.ok(f.personal.emailVerifiedAt);
 assert.ok(await bcrypt.compare("Original123",f.personal.passwordHash));
 await assert.rejects(service.confirmVerification(f.db,null,{token}),/inválido/);
});
test("failed send invalidates reset link and does not change password; expired and stale credential rejected",async()=>{
 const f=fixture();let raw;const reject=async msg=>{raw=msg.token;throw Error("provider");};
 assert.deepEqual(await service.requestReset(f.db,null,{email:f.personal.email},reject),{accepted:true});assert.ok(f.rows[0].expiresAt<=new Date());
 await assert.rejects(service.confirmReset(f.db,null,{token:raw,newPassword:"Changed1234",confirmPassword:"Changed1234"}),/expirado/);
 f.rows[0].updatedAt=new Date(Date.now()-120000);await service.requestReset(f.db,null,{email:f.personal.email},f.mailer);
 f.personal.passwordHash=bcrypt.hashSync("OutOfBand123",4);
 await assert.rejects(service.confirmReset(f.db,null,{token:f.messages[0].token,newPassword:"Changed1234",confirmPassword:"Changed1234"}),/inválido/);
 assert.ok(await bcrypt.compare("OutOfBand123",f.personal.passwordHash));
});

test("legacy individual student may verify and reset only the student credential, not staff identity",async()=>{
 const f=fixture();f.personal.staffAccess={passwordHash:"separate-staff-secret"};
 await service.requestVerification(f.db,f.personal,null,f.mailer);
 await service.confirmVerification(f.db,null,{token:f.messages[0].token});
 assert.ok(f.personal.emailVerifiedAt);assert.equal(f.personal.staffAccess.passwordHash,"separate-staff-secret");
 await service.requestReset(f.db,null,{email:f.personal.email},f.mailer);
 await service.confirmReset(f.db,null,{token:f.messages[1].token,newPassword:"Changed1234",confirmPassword:"Changed1234"});
 assert.ok(await bcrypt.compare("Changed1234",f.personal.passwordHash));assert.equal(f.personal.staffAccess.passwordHash,"separate-staff-secret");
});
test("school staff-backed and synthetic internal accounts cannot get student tokens",async()=>{
 const f=fixture();f.school.staffAccess={};await assert.rejects(service.requestVerification(f.db,f.school,"schoolcode",f.mailer),{status:403});
 f.personal.staffAccess={};f.personal.email="internal@staff.vestibule.invalid";await assert.rejects(service.requestVerification(f.db,f.personal,null,f.mailer),{status:403});
 assert.equal(f.messages.length,0);
});
test("staff resets selected active account only, using registered address and tenant, with cooldown and no token disclosure",async()=>{
 const f=fixture(),audit=[];
 f.db.staffAudit={create:async({data})=>audit.push(data)};
 const staff={studentId:"staff",role:"SALES",active:true};
 await assert.rejects(service.requestStaffReset(f.db,{...staff,role:"CONTENT"},f.personal.id,null,f.mailer),{status:403});
 await assert.rejects(service.requestStaffReset(f.db,staff,f.school.id,null,f.mailer),{status:404});
 assert.deepEqual(await service.requestStaffReset(f.db,staff,f.personal.id,null,f.mailer),{sent:true});
 assert.equal(f.messages[0].to,f.personal.email);assert.equal(f.messages[0].code,null);
 await assert.rejects(service.requestStaffReset(f.db,staff,f.personal.id,null,f.mailer),{status:429});
 assert.deepEqual(await service.requestStaffReset(f.db,staff,f.school.id,"schoolcode",f.mailer),{sent:true});
 assert.equal(f.messages[1].code,"schoolcode");assert.equal(audit.length,2);
 assert.ok(!JSON.stringify(audit).includes(f.messages[0].token));
});