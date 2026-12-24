const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");
const { createHash } = require("node:crypto");
const { createStaffIdentity, requireStaffRole } = require("../src/middlewares/staffIdentity");
const { staffLogin, getStaffSession } = require("../src/services/StaffAuthService");
const { issueStaffToken, verifyStaffToken } = require("../src/services/staffJwt");
const { issueSessionToken, verifySessionToken } = require("../src/services/sessionJwt");

process.env.JWT_SECRET ||= "test-only-staff-key-never-for-production-1234567";
const activeUser = {id:"student1",role:"STUDENT",status:"ACTIVE",name:"Test",email:"student@example.invalid"};
const activeStaff = {studentId:"student1",username:"admin_test",role:"ADMIN",active:true,student:activeUser};
const hashes = token => createHash("sha256").update(token).digest("hex");
function run(middleware, req) {
  const state = {code:200,next:false,headers:{}};
  const res = {set(k,v){state.headers[k]=v;return this;},status(code){state.code=code;return this;},json(body){state.body=body;return this;}};
  return Promise.resolve(middleware(req,res,error=>{if(error) throw error;state.next=true;})).then(()=>state);
}
function bearer(token) { return {get: () => token ? "Bearer "+token : ""}; }

test("student and staff JWT audiences are cryptographically separated", () => {
  const studentToken = issueSessionToken("student1").token;
  const staffToken = issueStaffToken("student1").token;
  assert.equal(verifyStaffToken(studentToken),null);
  assert.equal(verifySessionToken(staffToken),null);
  assert.equal(verifyStaffToken(staffToken).sub,"student1");
});

test("student tokens, user/header spoofing and missing tokens cannot authorize staff",async()=>{
  const db = {staffSession:{findUnique:async()=>{throw new Error("must reject before DB")}}};
  const token = issueSessionToken("student1").token;
  const spoof = {...bearer(token),user:activeUser,staff:activeStaff,headers:{"x-role":"ADMIN"}};
  assert.equal((await run(createStaffIdentity(db),spoof)).code,401);
  assert.equal((await run(createStaffIdentity(db),{staff:activeStaff})).code,401);
});

test("staff role is fetched from selected DB fields and revoked immediately",async()=>{
  const {token,expiresAt} = issueStaffToken("student1");
  const staff = {...activeStaff,role:"SALES"};
  const row = {id:"session1",studentId:"student1",expiresAt,staff};
  const db = {staffSession:{findUnique:async({where})=>{assert.equal(where.tokenHash,hashes(token));return row}}};
  const req = bearer(token);
  assert.equal((await run(createStaffIdentity(db),req)).next,true);
  assert.equal(req.staff.role,"SALES");
  assert.equal(req.user.id,"student1");
  assert.equal(req.staffSessionId,"session1");
  assert.equal((await run(requireStaffRole("ADMIN"),req)).code,403);
  assert.equal((await run(requireStaffRole("ADMIN","SALES"),req)).next,true);
  staff.active = false;
  assert.equal((await run(createStaffIdentity(db),req)).code,401);
  staff.active = true;row.expiresAt = new Date(0);
  assert.equal(await getStaffSession(db,token),null);
  row.expiresAt = expiresAt;staff.student = {...activeUser,status:"SUSPENDED"};
  assert.equal(await getStaffSession(db,token),null);
});

test("staff login uses normalized username and independent password; no credential leakage",async()=>{
  const passwordHash=await bcrypt.hash("staff-test-123",4);
  const staff={...activeStaff,passwordHash};
  let created = null;
  const db = {
    staffAccess: {findUnique: async ({where})=> where.username === "admin_test" || where.studentId === "student1" ? staff : null},
    staffSession: {deleteMany:async()=>{},create:async({data})=>{created=data}},
    $transaction: async fn=>fn(db)
  };
  const result=await staffLogin(db,{username:" ADMIN_TEST ",password:"staff-test-123"});
  assert.ok(result.token);
  assert.equal(result.staff.username,"admin_test");
  assert.equal(result.staff.passwordHash,undefined);
  assert.equal(created.tokenHash,hashes(result.token));
  assert.equal(created.studentId,"student1");
  assert.equal(verifySessionToken(result.token),null);
  await assert.rejects(()=>staffLogin(db,{username:activeUser.email,password:"staff-test-123"}),{status:401});
  await assert.rejects(()=>staffLogin(db,{username:"admin_test",password:"wrong"}),{status:401});
  staff.active=false;
  await assert.rejects(()=>staffLogin(db,{username:"admin_test",password:"staff-test-123"}),{status:401});
});

test("admin and content can operate simulations; seller and affiliate cannot",async()=>{
  for(const role of ["ADMIN","CONTENT"]) assert.equal((await run(requireStaffRole("ADMIN","CONTENT"),{staff:{active:true,role}})).next,true);
  for(const role of ["SALES","AFFILIATE"]) assert.equal((await run(requireStaffRole("ADMIN","CONTENT"),{staff:{active:true,role}})).code,403);
});
// Every allowed staff role combination is a union, not a scalar primary role.
test("staff role sets are canonical and fail closed on invalid or mixed ADMIN values",()=>{
  const {rolesOf,hasStaffRole,operationRole}=require("../src/services/staffRoles");
  const cases=[
    [["SALES"],"SALES"],
    [["AFFILIATE"],"AFFILIATE"],
    [["CONTENT"],"CONTENT"],
    [["SALES","AFFILIATE"],"SALES"],
    [["AFFILIATE","CONTENT"],"AFFILIATE"],
    [["CONTENT","SALES"],"SALES"],
    [["CONTENT","AFFILIATE","SALES"],"SALES"],
    [["ADMIN"],"ADMIN"]
  ];
  for(const [roles,operation] of cases){
    const staff={role:"CONTENT",roles};
    assert.deepEqual(new Set(rolesOf(staff)),new Set(roles));
    assert.equal(operationRole(staff),operation);
    for(const role of ["ADMIN","SALES","AFFILIATE","CONTENT"])assert.equal(hasStaffRole(staff,role),roles.includes(role));
  }
  assert.deepEqual(rolesOf({role:"SALES"}),["SALES"]);
  for(const roles of [[],null,undefined,"ADMIN",["ADMIN","CONTENT"],["SALES","UNKNOWN"],["SALES","SALES"],[null]]){
    assert.deepEqual(rolesOf({role:"ADMIN",roles}),[]);
    assert.equal(hasStaffRole({role:"ADMIN",roles},"ADMIN","CONTENT"),false);
    assert.equal(operationRole({role:"ADMIN",roles}),null);
  }
  assert.deepEqual(rolesOf({role:"ADMIN",roles:["SALES","CONTENT"]}),["SALES","CONTENT"]);
  assert.equal(hasStaffRole({role:"ADMIN",roles:["SALES","CONTENT"]},"ADMIN"),false);
});

test("multi-role JWT session picks authoritative permissions on every request",async()=>{
  const {token,expiresAt}=issueStaffToken("student1");
  const staff={...activeStaff,role:"CONTENT",roles:["SALES","AFFILIATE","CONTENT"]};
  const db={staffSession:{findUnique:async({select})=>{
    assert.equal(select.staff.select.roles,true);
    return {id:"multi-session",studentId:"student1",expiresAt,staff};
  }}};
  const req=bearer(token);
  assert.equal((await run(createStaffIdentity(db),req)).next,true);
  assert.deepEqual(req.staff.roles,["SALES","AFFILIATE","CONTENT"]);
  for(const allowed of ["SALES","AFFILIATE","CONTENT"])assert.equal((await run(requireStaffRole(allowed),req)).next,true);
  assert.equal((await run(requireStaffRole("ADMIN"),req)).code,403);
  staff.roles=["SALES"];
  assert.equal((await run(createStaffIdentity(db),req)).next,true);
  assert.equal((await run(requireStaffRole("CONTENT"),req)).code,403);
  assert.equal((await run(requireStaffRole("SALES"),req)).next,true);
  staff.roles=[];
  assert.equal((await run(createStaffIdentity(db),req)).code,401);
  staff.roles=["ADMIN","SALES"];
  assert.equal((await run(createStaffIdentity(db),req)).code,401);
});
