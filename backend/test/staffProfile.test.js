const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt"),{updateProfile,updateSecurity}=require("../src/services/StaffProfileService");
const staff={studentId:"admin",role:"ADMIN",roles:["ADMIN"],active:true,removedAt:null,student:{id:"admin",status:"ACTIVE",role:"STUDENT",name:"Original",email:"student@example.invalid"},username:"admin_old"};
const dbTx=tx=>({$transaction:async(fn,opt)=>{assert.equal(opt.isolationLevel,"Serializable");return fn(tx)}});
test("profile rejects non-administrators or fields that alter their privileges",async()=>{
 for(const role of ["SALES","CONTENT","AFFILIATE"])await assert.rejects(()=>updateProfile({}, {...staff,role,roles:[role]},{displayName:"New display"}),{status:403});
 for(const invalid of [{role:"ADMIN"},{studentId:"other"},{contactEmail:"bad"},{contactPhone:"1"},{displayName:"a"}])await assert.rejects(()=>updateProfile({},staff,invalid),{status:400});
});
test("personal data stays in StaffAccess, not the linked student",async()=>{
 let saved,audit;const db=dbTx({staffAccess:{findUnique:async()=>staff,update:async({where,data,select})=>{assert.equal(where.studentId,"admin");assert.equal(select.passwordHash,undefined);saved=data;return {...staff,...data};}},staffAudit:{create:async({data})=>{audit=data}}});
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
 await assert.rejects(()=>updateSecurity({}, {...staff,role:"SALES",roles:["SALES"]},"session",{currentPassword:"old",username:"new_admin"}),{status:403});
});
