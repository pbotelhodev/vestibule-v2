const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto"),jwt=require("jsonwebtoken");
const google=require("../src/services/GoogleAuthService");
const c={clientId:"test.apps.googleusercontent.com",clientSecret:"test",redirect:"https://vestibule.com.br/login",secret:"a".repeat(64)};
const verifier=crypto.randomBytes(32).toString("base64url"),challenge=google.challenge(verifier);
const {privateKey,publicKey}=crypto.generateKeyPairSync("rsa",{modulusLength:2048});
const jwk={...publicKey.export({format:"jwk"}),kid:"key",use:"sig"};
const token=(claims={},opts={})=>jwt.sign({email:"qa@gmail.com",email_verified:true,sub:"test-google-sub",nonce:"nonce",name:"QA",...claims},privateKey,{algorithm:"RS256",keyid:"key",issuer:"https://accounts.google.com",audience:c.clientId,expiresIn:"5m",...opts});
const fetcher=async()=>({ok:true,headers:new Headers(),json:async()=>({keys:[jwk]})});
test("OAuth start binds a one-use authorization exchange to PKCE, signed state and nonce",()=>{
 const start=google.start({challenge},c),url=new URL(start.url);
 assert.equal(url.origin,"https://accounts.google.com");assert.equal(url.searchParams.get("code_challenge"),challenge);
 assert.equal(url.searchParams.get("code_challenge_method"),"S256");assert.equal(url.searchParams.get("scope"),"openid email profile");
 assert.ok(url.searchParams.get("nonce"));assert.equal(url.searchParams.get("state"),start.state);
 assert.throws(()=>google.start({challenge},null),e=>e.status===503);
});
test("rejects wrong browser verifier before sending any network request",async()=>{
 const {state}=google.start({challenge},c);
 await assert.rejects(google.exchange({}, {state,code:"code",verifier:crypto.randomBytes(32).toString("base64url")},c,()=>{throw Error("network not allowed");}),e=>e.status===401);
});
test("validates Google's signature, audience, issuer, nonce and authority",async()=>{
 assert.equal((await google.verifyIdToken(token(),c,"nonce",fetcher)).sub,"test-google-sub");
 for(const t of [token({nonce:"wrong"}),token({email_verified:false}),token({email:"other@example.com"}),token({}, {audience:"wrong"}),token({}, {issuer:"https://example.org"}),token({}, {expiresIn:"-30s"})])await assert.rejects(google.verifyIdToken(t,c,"nonce",fetcher));
 const tampered=token().split(".");tampered[2]="A".repeat(tampered[2].length);await assert.rejects(google.verifyIdToken(tampered.join("."),c,"nonce",fetcher));
});
test("email match requires a link; allows a student identity from either environment but never staff",async()=>{
 const person={id:"student",email:"qa@gmail.com",role:"STUDENT",accountScope:"PERSONAL",status:"ACTIVE",deletedAt:null,googleId:null};
 const db={student:{findUnique:async()=>null,findFirst:async()=>person}};
 const id={sub:"google",email:person.email};assert.equal((await google.find(db,id)).existing.id,"student");
 const school={student:{findUnique:async()=>({...person,accountScope:"SCHOOL:abc",googleId:"google"})}};
 assert.equal((await google.find(school,id)).linked.accountScope,"SCHOOL:abc");
 const staff={student:{findUnique:async()=>({...person,role:"ADMIN",googleId:"google"})}};
 await assert.rejects(google.find(staff,id),e=>e.status===403);
 const linked={student:{findUnique:async()=>({...person,googleId:"google"})}};
 assert.equal((await google.find(linked,id)).linked.id,"student");
});
test("avatar claim is retained only from the verified Google ID token and approved CDN",async()=>{
 const picture="https://lh3.googleusercontent.com/a/verified=s96-c";
 assert.equal((await google.verifyIdToken(token({picture}),c,"nonce",fetcher)).picture,picture);
 assert.equal((await google.verifyIdToken(token({picture:"https://evil.example/a"}),c,"nonce",fetcher)).picture,null);
});

test("deleted Google accounts receive restoration guidance but cannot be authenticated or registered again",async()=>{
 const identity={sub:"google",email:"qa@gmail.com"};
 const account={id:"student",email:identity.email,role:"STUDENT",accountScope:"PERSONAL",status:"DELETED",deletedAt:new Date(),googleId:"google"};
 const deleted=e=>e.status===403&&e.message.includes("foi excluída")&&e.message.includes("restauração");
 await assert.rejects(google.find({student:{findUnique:async()=>account}},identity),deleted);
 await assert.rejects(google.find({student:{findUnique:async()=>null,findFirst:async()=>({...account,googleId:null})}},identity),deleted);
 await assert.rejects(google.find({student:{findUnique:async()=>({...account,email:"other@gmail.com"})}},identity),e=>e.status===403&&!e.message.includes("foi excluída"));
 await assert.rejects(google.find({student:{findUnique:async()=>({...account,role:"INSTITUTION"})}},identity),e=>e.status===403&&!e.message.includes("foi excluída"));
});

test("one Google identity may authorize verified sibling profiles but never unrelated or blocked records",()=>{
 const identity={sub:"google",email:"qa@gmail.com"};
 const base={email:identity.email,role:"STUDENT",status:"ACTIVE",deletedAt:null,passwordHash:"shared-hash",googleId:null};
 const owner={...base,id:"personal",accountScope:"PERSONAL",googleId:identity.sub};
 const school={...base,id:"school",accountScope:"SCHOOL:a"};
 const verified={...school,id:"verified",accountScope:"SCHOOL:b",passwordHash:"other",emailVerifiedAt:new Date()};
 const rows=[owner,school,verified,{...school,id:"unverified",passwordHash:"other"},{...school,id:"foreign",email:"other@gmail.com"},{...school,id:"blocked",status:"SUSPENDED"},{...school,id:"deleted",deletedAt:new Date()},{...school,id:"staff",role:"ADMIN"},{...school,id:"mismatch-google",googleId:"other-google"}];
 assert.deepEqual(google.trustedProfiles(rows,owner,identity).map(row=>row.id),["personal","school","verified"]);
});
test("Google signup can start from a previously existing school profile, with no duplicate individual record",async()=>{
 const identity={sub:"google",email:"qa@gmail.com"};
 const school={id:"school",email:identity.email,role:"STUDENT",accountScope:"SCHOOL:a",status:"ACTIVE",deletedAt:null,googleId:null};
 const db={student:{findUnique:async()=>null,findFirst:async({where})=>where.accountScope==="PERSONAL"?null:school}};
 assert.deepEqual(await google.find(db,identity),{existing:school});
});
test("signed OAuth intent isolates institutional access and personal checkout",()=>{
 const state=google.start({challenge,schoolCode:"school-a",signup:true,personalOnly:true},c).state;
 assert.deepEqual(jwt.verify(state,c.secret).intent,{schoolCode:"school-a",signup:true,personalOnly:false});
 assert.deepEqual(google.googleIntent({personalOnly:true}),{schoolCode:null,signup:false,personalOnly:true});
 assert.throws(()=>google.googleIntent({schoolCode:"https://other.example"}),e=>e.status===400);
});
test("Google login returns account grants scoped to confirmed profiles; a school cannot redeem a personal grant",async()=>{
 const identity={sub:"test-google-sub",email:"qa@gmail.com"};
 const base={email:identity.email,role:"STUDENT",status:"ACTIVE",deletedAt:null,passwordHash:"shared",googleId:null,emailVerifiedAt:new Date()};
 const owner={...base,id:"personal",accountScope:"PERSONAL",googleId:identity.sub};
 const school={...base,id:"school-profile",accountScope:"SCHOOL:school-id",institutionCode:"school-a",studentType:"INSTITUTIONAL"};
 const institution={id:"school-id",name:"School A",institutionCode:"school-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const grants=[];
 const db={student:{findUnique:async()=>owner,findMany:async({where})=>where.role==="INSTITUTION"?[institution]:[owner,school],findFirst:async()=>institution},institutionMembershipRequest:{findFirst:async()=>({id:"membership"})},studentLoginGrant:{create:async({data})=>{grants.push(data);}}};
 const {state}=google.start({challenge},c);
 const nonce=jwt.verify(state,c.secret).nonce;
 const oauth=async(url)=>url.includes("/token")?{ok:true,json:async()=>({id_token:token({nonce})})}:fetcher(url);
 const result=await google.exchange(db,{code:"code",state,verifier},c,oauth);
 assert.equal(result.choices.length,2);assert.equal(result.token,undefined);
 assert.equal(grants.find(g=>g.studentId===school.id).tenantId,institution.id);
 assert.equal(grants.find(g=>g.studentId===owner.id).tenantId,null);
 const schoolState=google.start({challenge,schoolCode:"school-a"},c).state;
 const schoolNonce=jwt.verify(schoolState,c.secret).nonce;
 const schoolOauth=async(url)=>url.includes("/token")?{ok:true,json:async()=>({id_token:token({nonce:schoolNonce})})}:fetcher(url);
 const direct=await google.exchange(db,{code:"code",state:schoolState,verifier},c,schoolOauth);
 assert.equal(direct.selectedSchool,"school-a");assert.equal(direct.choices.length,1);assert.equal(direct.choices[0].type,"institution");
});

test("existing unverified profiles are linked only after the shared password is proven; no new student is created",async()=>{
 const bcrypt=require("bcrypt"),pw="same-existing-password";
 const identity={sub:"test-google-sub",email:"qa@gmail.com"};
 const base={email:identity.email,role:"STUDENT",status:"ACTIVE",deletedAt:null,googleId:null,emailVerifiedAt:null};
 const owner={...base,id:"personal",accountScope:"PERSONAL",passwordHash:await bcrypt.hash(pw,4)};
 const school={...base,id:"school-profile",accountScope:"SCHOOL:school-id",institutionCode:"school-a",studentType:"INSTITUTIONAL",passwordHash:await bcrypt.hash(pw,4)};
 const institution={id:"school-id",name:"School A",institutionCode:"school-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const rows=[owner,school],grants=[];
 const db={
  $transaction:async fn=>fn(db),
  student:{
   findUnique:async({where})=>rows.find(r=>where.id?r.id===where.id:r.googleId===where.googleId)||null,
   findFirst:async({where})=>where.role==="INSTITUTION"?institution:rows.find(r=>r.accountScope===where.accountScope)||null,
   findMany:async({where})=>where.role==="INSTITUTION"?[institution]:rows.filter(r=>where.emailVerifiedAt===null?r.emailVerifiedAt===null:true),
   updateMany:async({where,data})=>{const r=rows.find(r=>r.id===where.id);if(!r||r.googleId!==where.googleId||r.passwordHash!==where.passwordHash)return {count:0};Object.assign(r,data);return {count:1};},
   create:async()=>assert.fail("Must not create another account")
  },
  institutionMembershipRequest:{findFirst:async()=>({id:"membership"})},
  studentLoginGrant:{create:async ({data})=>grants.push(data)}
 };
 const {state}=google.start({challenge},c),nonce=jwt.verify(state,c.secret).nonce;
 const oauth=async(url)=>url.includes("/token")?{ok:true,json:async()=>({id_token:token({nonce})})}:fetcher(url);
 const result=await google.exchange(db,{code:"code",state,verifier},c,oauth);
 assert.equal(result.flow,"link");assert.equal(owner.googleId,null);
 await assert.rejects(google.complete(db,{proof:result.proof,verifier,password:"incorrect"},c),e=>e.status===401);
 assert.equal(owner.googleId,null);assert.equal(school.emailVerifiedAt,null);
 const linked=await google.complete(db,{proof:result.proof,verifier,password:pw},c);
 assert.equal(owner.googleId,identity.sub);assert.ok(owner.emailVerifiedAt);assert.ok(school.emailVerifiedAt);
 assert.equal(linked.choices.length,2);assert.equal(rows.length,2);
});

test("school-only deactivation preserves the verified Google identity for other active profiles",async()=>{
 const identity={sub:"google",email:"qa@gmail.com"};
 const owner={id:"school",email:identity.email,role:"STUDENT",accountScope:"SCHOOL:a",status:"SUSPENDED",statusReason:"INSTITUTION",deletedAt:null,googleId:identity.sub,passwordHash:"shared"};
 const personal={...owner,id:"personal",accountScope:"PERSONAL",status:"ACTIVE",statusReason:null,googleId:null,emailVerifiedAt:new Date()};
 const db={student:{findUnique:async()=>owner}};
 assert.equal((await google.find(db,identity)).linked.id,owner.id);
 assert.deepEqual(google.trustedProfiles([owner,personal],owner,identity).map(row=>row.id),[personal.id]);
 const protectedOwner={...owner,statusReason:"SECURITY",updatedAt:new Date()};
 process.env.JWT_SECRET="institution-portal-test-secret-with-more-than-32-bytes";
 await assert.rejects(google.find({student:{findUnique:async()=>protectedOwner}},identity),e=>e.statusCode===403);
});
