const test=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const auth=require("../src/services/InstitutionPortalAuthService");
const {createTemporaryPassword,temporaryAllowed}=require("../src/services/InstitutionTemporaryPassword");
const {createInstitutionIdentity}=require("../src/middlewares/institutionIdentity");
const google=require("../src/services/InstitutionGoogleAuthService");
process.env.JWT_SECRET="test-institution-temporary-password-fixture-32-bytes";
const school={id:"school-a",name:"School A",email:"school@example.invalid",institutionCode:"school-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
async function setup(){
 const temporary=await createTemporaryPassword();
 const member={id:"member-a",institutionId:school.id,isMaster:true,role:"ADMIN",name:"Conta master",email:school.email,active:true,subjects:[],...temporary.data};
 const sessions=new Map(),audits=[];
 const db={$transaction:fn=>fn(db),student:{findMany:async()=>[school],findFirst:async()=>school},
 institutionTeamMember:{findMany:async()=>[member],findFirst:async({where})=>where.id?.not?null:member,update:async({data})=>{Object.assign(member,data);return member;},updateMany:async({where,data})=>{if(where.passwordHash!==member.passwordHash||where.mustChangePassword!==member.mustChangePassword||where.temporaryPasswordExpiresAt&&member.temporaryPasswordExpiresAt<=where.temporaryPasswordExpiresAt.gt)return {count:0};Object.assign(member,data);return {count:1}}},
 institutionProfile:{findUnique:async()=>({institutionId:school.id,planStatus:"NOT_CONFIGURED",moduleIds:[]})},
 institutionSession:{create:async({data})=>{sessions.set(data.tokenHash,{id:"session"+sessions.size,...data});},findUnique:async({where})=>sessions.get(where.tokenHash)||null,deleteMany:async({where})=>{if(!where.expiresAt)sessions.clear();return {count:1}}},
 staffAccess:{findUnique:async()=>({studentId:"staff-admin",role:"ADMIN",roles:["ADMIN"],active:true,student:{status:"ACTIVE"}})},staffAudit:{create:async({data})=>audits.push(data)}};
 const login=p=>auth.institutionLogin(db,{code:school.institutionCode,email:member.email,password:p});
 return {db,member,sessions,audits,login,secret:temporary.secret};
}
test("CSPRNG secret hash only, expiry and uniqueness",async()=>{
 const {secret,data}=await createTemporaryPassword(new Date("2027-01-02T00:00:00Z"));
 assert.equal(secret.temporaryPassword.length,32);
 assert.ok(await bcrypt.compare(secret.temporaryPassword,data.passwordHash));
 assert.equal(+secret.temporaryPasswordExpiresAt,+new Date("2027-01-05T00:00:00Z"));
 assert.equal(temporaryAllowed(data,new Date("2027-01-05T00:00:00Z")),false);
 assert.equal(JSON.stringify(data).includes(secret.temporaryPassword),false);
 assert.notEqual(secret.temporaryPassword,(await createTemporaryPassword()).secret.temporaryPassword);
});
test("initial login limits all institution data; change revokes session, old password; new password works",async()=>{
 const f=await setup();
 const login=await f.login(f.secret.temporaryPassword);
 assert.equal(login.member.mustChangePassword,true);assert.equal(login.contract,null);assert.deepEqual(login.permissions,{});assert.equal(login.member.passwordHash,undefined);
 assert.equal(await auth.contextFor(f.db,f.member.id,school.id),null);
 let status=200,body,next=false;
 const req={get:()=> "Bearer "+login.token};
 const res={set(){},status(c){status=c;return this;},json(b){body=b;}};
 await createInstitutionIdentity(f.db)(req,res,()=>{next=true;});
 assert.equal(status,403);assert.equal(body.code,"PASSWORD_CHANGE_REQUIRED");assert.equal(next,false);
 await createInstitutionIdentity(f.db,{allowTemporary:true})(req,res,()=>{next=true;});
 assert.equal(next,true);
 await assert.rejects(()=>auth.changeInstitutionPassword(f.db,login.member,{currentPassword:f.secret.temporaryPassword,newPassword:f.secret.temporaryPassword,confirmPassword:f.secret.temporaryPassword}));
 const changed=await auth.changeInstitutionPassword(f.db,login.member,{currentPassword:f.secret.temporaryPassword,newPassword:"MyNewPassword123!",confirmPassword:"MyNewPassword123!"});
 assert.deepEqual(changed,{changed:true});assert.equal(f.sessions.size,0);assert.equal(await auth.getInstitutionSession(f.db,login.token),null);
 assert.equal(f.member.mustChangePassword,false);assert.equal(f.member.temporaryPasswordExpiresAt,null);
 await assert.rejects(()=>f.login(f.secret.temporaryPassword),{status:401});
 assert.equal((await f.login("MyNewPassword123!")).member.mustChangePassword,false);
 assert.equal(JSON.stringify(f.audits).includes(f.secret.temporaryPassword),false);
});
test("expiration prevents login and existing temporary session on every request",async()=>{
 const f=await setup();const login=await f.login(f.secret.temporaryPassword);
 f.member.temporaryPasswordExpiresAt=new Date(Date.now()-1);
 await assert.rejects(()=>f.login(f.secret.temporaryPassword),{status:401});assert.equal(await auth.getInstitutionSession(f.db,login.token),null);
});
test("only live platform admin rotates master temporary credential, revoking prior password and session",async()=>{
 const f=await setup(),people=require("../src/services/InstitutionPeopleService");
 const admin={studentId:"staff-admin",role:"ADMIN",roles:["ADMIN"],active:true};
 const login=await f.login(f.secret.temporaryPassword);
 await assert.rejects(()=>people.setPlatformMemberCredentials(f.db,{...admin,roles:["SALES"]},school.id,f.member.id,{temporary:true}),{status:403});
 await assert.rejects(()=>people.setPlatformMemberCredentials(f.db,admin,school.id,f.member.id,{password:"NewUnsetPassword123!"}),{status:409});
 const result=await people.setPlatformMemberCredentials(f.db,admin,school.id,f.member.id,{temporary:true});
 assert.notEqual(result.temporaryPassword,f.secret.temporaryPassword);assert.equal(result.item.passwordHash,undefined);
 assert.equal(JSON.stringify(f.audits).includes(result.temporaryPassword),false);
 assert.equal(await auth.getInstitutionSession(f.db,login.token),null);
 await assert.rejects(()=>f.login(f.secret.temporaryPassword),{status:401});assert.equal((await f.login(result.temporaryPassword)).member.mustChangePassword,true);
});
test("HTTP institution auth route and protected resource with injected DB",async()=>{
 const f=await setup();
 const express=require("express"),{once}=require("node:events");
 const prismaPath=require.resolve("../src/db/prisma"),previous=require.cache[prismaPath];
 require.cache[prismaPath]={id:prismaPath,filename:prismaPath,loaded:true,exports:f.db};
 const app=express();app.use(express.json());
 app.use("/api/institution-auth",require("../src/routes/InstitutionAuthRoute"));
 app.get("/api/institution/data",require("../src/middlewares/institutionIdentity").institutionIdentity,(_req,res)=>res.json({private:true}));
 const server=app.listen(0,"127.0.0.1");await once(server,"listening");
 try{
  const base="http://127.0.0.1:"+server.address().port;
  const post=(url,body,token)=>fetch(base+url,{method:"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:JSON.stringify(body)});
  const login=await post("/api/institution-auth/login",{code:school.institutionCode,email:school.email,password:f.secret.temporaryPassword});assert.equal(login.status,200);const {token,member,contract}=await login.json();assert.equal(member.mustChangePassword,true);assert.equal(contract,null);
  const protectedResponse=await fetch(base+"/api/institution/data",{headers:{authorization:"Bearer "+token}});assert.equal(protectedResponse.status,403);
  const change=await post("/api/institution-auth/change-password",{currentPassword:f.secret.temporaryPassword,newPassword:"NewFixturePassword123!",confirmPassword:"NewFixturePassword123!"},token);assert.equal(change.status,200);
  assert.equal((await fetch(base+"/api/institution/data",{headers:{authorization:"Bearer "+token}})).status,401);
 }finally{server.closeAllConnections();server.close();if(previous)require.cache[prismaPath]=previous;else delete require.cache[prismaPath];}
});