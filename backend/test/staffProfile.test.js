const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt"),{updateProfile,updateSecurity}=require("../src/services/StaffProfileService");
const staff={studentId:"admin",role:"ADMIN",roles:["ADMIN"],active:true,removedAt:null,student:{id:"admin",status:"ACTIVE",role:"STUDENT",name:"Original",email:"student@example.invalid"},username:"admin_old"};
const dbTx=tx=>({$transaction:async(fn,opt)=>{assert.equal(opt.isolationLevel,"Serializable");return fn(tx)}});
test("profile rejects inactive/removed or unauthorized roles and fields that alter privileges",async()=>{
 for(const patch of [{roles:[]},{roles:["ADMIN","SALES"]},{active:false},{removedAt:new Date()}])await assert.rejects(()=>updateProfile({}, {...staff,...patch},{displayName:"New display"}),{status:403});
 for(const invalid of [{role:"ADMIN"},{studentId:"other"},{contactEmail:"bad"},{contactPhone:"1"},{displayName:"a"}])await assert.rejects(()=>updateProfile({},staff,invalid),{status:400});
});
test("personal data stays in StaffAccess, not the linked student",async()=>{
 let saved,audit;const current={...staff,contactPhone:"38999999999"};const db=dbTx({staffAccess:{findUnique:async()=>current,update:async({where,data,select})=>{assert.equal(where.studentId,"admin");assert.equal(select.passwordHash,undefined);saved=data;return {...staff,...data};}},staffAudit:{create:async({data})=>{audit=data}}});
 await assert.rejects(()=>updateProfile(db,staff,{contactPhone:"(38) 98888-8888"}),{status:409});
 assert.equal(saved,undefined);
 const result=await updateProfile(db,staff,{displayName:"  Don Admin ",contactEmail:" ADMIN@EXAMPLE.INVALID ",contactPhone:"(38) 99999-9999"});
 assert.deepEqual(saved,{displayName:"Don Admin",contactEmail:"admin@example.invalid",contactPhone:"38999999999"});assert.equal(result.student.name,"Original");assert.equal(result.student.email,"student@example.invalid");assert.equal(audit.action,"UPDATE_OWN_STAFF_PROFILE");assert.deepEqual(audit.details,{fields:["displayName","contactEmail","contactPhone"]});
});
test("security change checks current password and revokes all other sessions",async()=>{
 const passwordHash=await bcrypt.hash("oldpass-123",4);let saved,revoked,audit;
 const db=dbTx({staffAccess:{findUnique:async()=>({...staff,passwordHash}),update:async({where,data,select})=>{assert.equal(where.studentId,"admin");assert.equal(select.passwordHash,undefined);saved=data;return {...staff,username:data.username};}},staffSession:{findUnique:async()=>({studentId:"admin",expiresAt:new Date(Date.now()+60000)}),deleteMany:async({where})=>{revoked=where}},staffAudit:{create:async({data})=>{audit=data}}});
 await assert.rejects(()=>updateSecurity(db,staff,"session",{currentPassword:"wrong",username:"new_admin"}),{status:403});
 assert.equal(saved,undefined);
 const result=await updateSecurity(db,staff,"session",{currentPassword:"oldpass-123",username:" New_Admin ",newPassword:"newpass-123"});
 assert.equal(result.username,"new_admin");assert.ok(await bcrypt.compare("newpass-123",saved.passwordHash));assert.deepEqual(revoked,{studentId:"admin",id:{not:"session"}});assert.equal(audit.action,"UPDATE_OWN_STAFF_SECURITY");assert.deepEqual(audit.details,{usernameChanged:true,passwordChanged:true,otherSessionsRevoked:true});assert.equal(result.passwordHash,undefined);
});
test("security route and service cannot mutate a different account or accept role fields",async()=>{
 await assert.rejects(()=>updateSecurity({},staff,"session",{currentPassword:"old",newPassword:"tiny"}),{status:400});
 await assert.rejects(()=>updateSecurity({},staff,"session",{currentPassword:"old",username:"new_admin",studentId:"other"}),{status:400});
 await assert.rejects(()=>updateSecurity({}, {...staff,role:"SALES",roles:["SALES"],active:false},"session",{currentPassword:"old",username:"new_admin"}),{status:403});
});

test("each valid staff role including multi-role may edit only their own profile and credentials",async()=>{
 const passwordHash=await bcrypt.hash("initial-password",4);
 for(const roles of [["ADMIN"],["SALES"],["AFFILIATE"],["CONTENT"],["SALES","AFFILIATE","CONTENT"]]){
  const actor={...staff,studentId:"self",role:roles[0],roles};
  let write,revoked;
  const db=dbTx({
   staffAccess:{findUnique:async({where})=>{assert.deepEqual(where,{studentId:"self"});return {...actor,passwordHash};},update:async({where,data,select})=>{assert.deepEqual(where,{studentId:"self"});assert.equal(select.passwordHash,undefined);write=data;return {...actor,...Object.fromEntries(Object.entries(data).filter(([k])=>k!=="passwordHash"))};}},
   staffAudit:{create:async({data})=>{assert.equal(data.actorStudentId,"self");assert.equal(data.targetId,"self");}},
   staffSession:{findUnique:async()=>({studentId:"self",expiresAt:new Date(Date.now()+60000)}),deleteMany:async({where})=>{revoked=where;}}
  });
  const result=await updateProfile(db,actor,{displayName:"Pessoa Teste",contactEmail:"owner@example.invalid"});
  assert.equal(result.displayName,"Pessoa Teste");assert.deepEqual(result.roles,roles);assert.deepEqual(write,{displayName:"Pessoa Teste",contactEmail:"owner@example.invalid"});
  await assert.rejects(updateProfile(db,actor,{commissionBps:1000}),{status:400});
  await assert.rejects(updateSecurity(db,actor,"session",{currentPassword:"wrong",username:"own-new"}),{status:403});
  const secured=await updateSecurity(db,actor,"session",{currentPassword:"initial-password",username:"own-new"});
  assert.equal(secured.username,"own-new");assert.deepEqual(revoked,{studentId:"self",id:{not:"session"}});
 }
});

test("self-profile route gates accept all four valid roles and reject invalid/inactive staff",async()=>{
 const router=require("../src/routes/StaffIdentityRoute");
 for(const layer of router.stack.filter(l=>l.route&&l.route.methods.patch)){
  const gate=layer.route.stack[0].handle;
  for(const roles of [["ADMIN"],["SALES"],["AFFILIATE"],["CONTENT"],["SALES","CONTENT"],[],["ADMIN","SALES"]]){
   for(const active of [true,false]){
    let called=false,status;gate({staff:{...staff,roles,active}},{status:s=>{status=s;return{json(){}}}},()=>{called=true});
    const allowed=active&&roles.length>0&&!(roles.includes("ADMIN")&&roles.length>1);
    assert.equal(called,allowed);
    if(!allowed)assert.equal(status,403);
   }
  }
 }
});
