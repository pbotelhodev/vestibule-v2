const test = require("node:test");
const assert = require("node:assert/strict");
const { createStaffIdentity, requireStaffRole } = require("../src/middlewares/staffIdentity");
const activeUser={id:"student1",role:"STUDENT",status:"ACTIVE"};
function run(middleware,req) {
  const state={code:200,next:false,headers:{}};
  const res={set(k,v){state.headers[k]=v;return this;},status(code){state.code=code;return this;},json(body){state.body=body;return this;}};
  const next=(error)=>{if(error) throw error;state.next=true;};
  return Promise.resolve(middleware(req,res,next)).then(()=>state);
}
test("staff identity cannot be bypassed with spoofed roles or headers",async()=>{
  const db={staffAccess:{findUnique:async({where})=>{assert.equal(where.studentId,"student1");return null;}}};
  assert.equal((await run(createStaffIdentity(db),{user:activeUser,staff:{active:true,role:"ADMIN"},headers:{"x-role":"ADMIN"}})).code,403);
  assert.equal((await run(createStaffIdentity(db),{user:{...activeUser,status:"SUSPENDED"}})).code,401);
  assert.equal((await run(createStaffIdentity(db),{})).code,401);
});
test("staff role is fetched from DB and can be revoked immediately",async()=>{
  const row={studentId:"student1",role:"SALES",active:true,student:activeUser};
  const db={staffAccess:{findUnique:async()=>row}};
  const req={user:activeUser};
  assert.equal((await run(createStaffIdentity(db),req)).next,true);
  assert.equal(req.staff.role,"SALES");
  assert.equal((await run(requireStaffRole("ADMIN"),req)).code,403);
  assert.equal((await run(requireStaffRole("ADMIN","SALES"),req)).next,true);
  row.active=false;
  assert.equal((await run(createStaffIdentity(db),req)).code,403);
});
test("admin and content can use restricted content operations; seller cannot",async()=>{
  for(const role of ["ADMIN","CONTENT"]) assert.equal((await run(requireStaffRole("ADMIN","CONTENT"),{staff:{active:true,role}})).next,true);
  assert.equal((await run(requireStaffRole("ADMIN","CONTENT"),{staff:{active:true,role:"SALES"}})).code,403);
});