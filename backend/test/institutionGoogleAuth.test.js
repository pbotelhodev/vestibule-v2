const test=require("node:test"),assert=require("node:assert/strict"),bcrypt=require("bcrypt"),crypto=require("node:crypto"),jwt=require("jsonwebtoken");
const service=require("../src/services/InstitutionGoogleAuthService");
const google=require("../src/services/GoogleAuthService");
process.env.JWT_SECRET="institution-google-test-secret-".repeat(3);
const identity={email:"manager@gmail.com",sub:"google-subject"};
const password="TestPassword123";
async function fixture(){
 const member={id:"manager",institutionId:"school-a",email:identity.email,name:"Manager",role:"MANAGER",active:true,isMaster:false,subjects:[],passwordHash:await bcrypt.hash(password,4)};
 const schools=[{id:"school-a",institutionCode:"school-a",name:"School A",role:"INSTITUTION",status:"ACTIVE",deletedAt:null},{id:"school-b",institutionCode:"school-b",name:"School B",role:"INSTITUTION",status:"ACTIVE",deletedAt:null}];
 const links=new Map(),grants=new Map(),sessions=[],audit=[];
 const db={
  $transaction:async fn=>fn(db),
  student:{findMany:async({where})=>schools.filter(s=>s.institutionCode===where.institutionCode?.equals),findFirst:async({where})=>schools.find(s=>s.id===where.id)||null},
  institutionTeamMember:{findMany:async({where})=>member.institutionId===where.institutionId&&member.email===where.email.equals?[member]:[],findFirst:async({where})=>member.id===where.id&&member.institutionId===where.institutionId&&(!where.active||member.active)?member:null},
  institutionProfile:{findUnique:async()=>null},
  institutionGoogleIdentity:{findUnique:async({where})=>links.get(where.memberId)||null,upsert:async({where,create,update})=>{links.set(where.memberId,links.has(where.memberId)?{...links.get(where.memberId),...update}:create);}},
  institutionGoogleLoginGrant:{create:async({data})=>grants.set(data.tokenHash,data),findUnique:async({where})=>grants.get(where.tokenHash)||null,deleteMany:async({where})=>{let count=0;for(const [k,r] of grants){if(where.tokenHash===k&&+r.expiresAt>+where.expiresAt.gt||where.memberId===r.memberId&&+r.expiresAt<=+where.expiresAt.lte){grants.delete(k);count++;}}return {count};}},
  institutionSession:{deleteMany:async()=>({count:0}),create:async({data})=>sessions.push(data)},
  staffAudit:{create:async({data})=>audit.push(data)}
 };
 return {db,member,links,grants,sessions,audit};
}
test("institution member Google login requires password once, never creates student or grants permissions",async()=>{
 const f=await fixture(),first=await service.begin(f.db,identity,"school-a");
 assert.equal(first.needsLink,true);assert.equal(f.grants.size,0);
 await assert.rejects(service.complete(f.db,identity,"school-a",first,"bad"),{status:401});
 assert.equal(f.links.size,0);
 const result=await service.complete(f.db,identity,"school-a",first,password);
 assert.equal(result.institutionStaff.schoolCode,"school-a");
 assert.equal(f.sessions.length,0);assert.equal(f.audit.length,1);
 assert.equal(f.links.get(f.member.id).googleId,identity.sub);
 await assert.rejects(service.complete(f.db,identity,"school-a",first,password),{status:401});
 await assert.rejects(service.redeem(f.db,"school-b",{grant:result.institutionStaff.grant}),{status:401});
 await assert.rejects(service.redeem(f.db,null,{grant:result.institutionStaff.grant}),{status:401});
 const session=await service.redeem(f.db,"school-a",{grant:result.institutionStaff.grant});
 assert.equal(session.member.role,"MANAGER");assert.equal(session.permissions.canDelegateRoles,false);
 assert.equal(session.member.passwordHash,undefined);assert.equal(f.sessions.length,1);
 assert.equal(jwt.decode(session.token).aud,"vestibule-institution");
 await assert.rejects(service.redeem(f.db,"school-a",{grant:result.institutionStaff.grant}),{status:401});
 const next=await service.begin(f.db,identity,"school-a");
 assert.ok(next.institutionStaff.grant);assert.equal(next.needsLink,undefined);
 await assert.rejects(service.begin(f.db,{...identity,sub:"different-google"},"school-a"),{status:409});
});
test("rejects unregistered/inactive accounts and invalidates grants on credential or role change",async()=>{
 const f=await fixture();
 await assert.rejects(service.begin(f.db,identity,"school-b"),{status:403});
 await assert.rejects(service.begin(f.db,{...identity,email:"outsider@gmail.com"},"school-a"),{status:403});
 f.member.active=false;await assert.rejects(service.begin(f.db,identity,"school-a"),{status:403});f.member.active=true;
 const link=await service.begin(f.db,identity,"school-a");
 const result=await service.complete(f.db,identity,"school-a",link,password);
 f.member.role="TEACHER";
 await assert.rejects(service.redeem(f.db,"school-a",{grant:result.institutionStaff.grant}),{status:401});
 assert.equal((await service.begin(f.db,identity,"school-a")).needsLink,true);
 f.member.active=false;await assert.rejects(service.begin(f.db,identity,"school-a"),{status:403});
 assert.equal(f.sessions.length,0);
});
test("Google OAuth signed intent binds existing institutional staff instead of student signup",async()=>{
 const f=await fixture(),c={clientId:"test.apps.googleusercontent.com",clientSecret:"test",redirect:"https://vestibule.com.br/login",secret:"a".repeat(64)};
 const verifier=crypto.randomBytes(32).toString("base64url"),challenge=google.challenge(verifier);
 assert.throws(()=>google.start({challenge,institutionStaff:true},c),{status:400});
 assert.throws(()=>google.start({challenge,institutionStaff:true,schoolCode:"school-a",signup:true},c),{status:400});
 const {state}=google.start({challenge,institutionStaff:true,schoolCode:"school-a"},c);
 const claims=jwt.verify(state,c.secret);
 assert.equal(claims.intent.institutionStaff,true);
 const {privateKey,publicKey}=crypto.generateKeyPairSync("rsa",{modulusLength:2048});
 const jwk={...publicKey.export({format:"jwk"}),kid:"institution-key",use:"sig"};
 const idToken=jwt.sign({email:identity.email,email_verified:true,sub:identity.sub,nonce:claims.nonce},privateKey,{algorithm:"RS256",keyid:jwk.kid,issuer:"https://accounts.google.com",audience:c.clientId,expiresIn:"5m"});
 const fetcher=async url=>url.includes("/token")?{ok:true,json:async()=>({id_token:idToken})}:{ok:true,headers:new Headers(),json:async()=>({keys:[jwk]})};
 const result=await google.exchange(f.db,{code:"code",state,verifier},c,fetcher);
 assert.equal(result.flow,"institution-staff-link");assert.equal(result.schoolCode,"school-a");assert.equal(result.token,undefined);
 await assert.rejects(google.complete(f.db,{proof:result.proof,verifier:crypto.randomBytes(32).toString("base64url"),password},c),{status:401});
 assert.ok((await google.complete(f.db,{proof:result.proof,verifier,password},c)).institutionStaff.grant);
});

 test("automatic Google role detection prompts only when both profiles exist and preserves signed target",async()=>{
 const f=await fixture(),c={clientId:"test.apps.googleusercontent.com",clientSecret:"test",redirect:"https://vestibule.com.br/login",secret:"a".repeat(64)};
 const verifier=crypto.randomBytes(32).toString("base64url"),challenge=google.challenge(verifier);
 const {privateKey,publicKey}=crypto.generateKeyPairSync("rsa",{modulusLength:2048});
 const jwk={...publicKey.export({format:"jwk"}),kid:"automatic-key",use:"sig"};
 async function exchange(){
  const {state}=google.start({challenge,institutionAuto:true,schoolCode:"school-a"},c),claims=jwt.verify(state,c.secret);
  const idToken=jwt.sign({email:identity.email,email_verified:true,sub:identity.sub,nonce:claims.nonce},privateKey,{algorithm:"RS256",keyid:jwk.kid,issuer:"https://accounts.google.com",audience:c.clientId,expiresIn:"5m"});
  const fetcher=async url=>url.includes("/token")?{ok:true,json:async()=>({id_token:idToken})}:{ok:true,headers:new Headers(),json:async()=>({keys:[jwk]})};
  return google.exchange(f.db,{code:"code",state,verifier},c,fetcher);
 }
 assert.throws(()=>google.start({challenge,institutionAuto:true},c),{status:400});
 assert.throws(()=>google.start({challenge,institutionAuto:true,institutionStaff:true,schoolCode:"school-a"},c),{status:400});
 const onlyStaff=await exchange();assert.equal(onlyStaff.flow,"institution-staff-link");
 const findSchools=f.db.student.findMany;
 const learner={id:"student",email:identity.email,role:"STUDENT",accountScope:"SCHOOL:school-a",institutionCode:"school-a",studentType:"INSTITUTIONAL",status:"ACTIVE",deletedAt:null};
 f.db.student.findMany=async params=>params.where.role==="STUDENT"?[learner]:findSchools(params);
 f.db.institutionMembershipRequest={findFirst:async()=>({id:"approved"})};
 const both=await exchange();assert.equal(both.flow,"institution-role-choice");assert.deepEqual(both.roleChoices,["student","staff"]);
 assert.equal(f.grants.size,0);
 await assert.rejects(google.complete(f.db,{proof:both.proof,verifier,accountType:"admin"},c),{status:401});
 const staff=await google.complete(f.db,{proof:both.proof,verifier,accountType:"staff"},c);
 assert.equal(staff.flow,"institution-staff-link");
 const result=await google.complete(f.db,{proof:staff.proof,verifier,password},c);
 assert.equal(result.institutionStaff.schoolCode,"school-a");
 });
