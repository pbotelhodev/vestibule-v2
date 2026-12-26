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
test("email match requires a link; never authenticates school or staff identities",async()=>{
 const person={id:"student",email:"qa@gmail.com",role:"STUDENT",accountScope:"PERSONAL",status:"ACTIVE",deletedAt:null,googleId:null};
 const db={student:{findUnique:async()=>null,findFirst:async()=>person}};
 const id={sub:"google",email:person.email};assert.equal((await google.find(db,id)).existing.id,"student");
 const school={student:{findUnique:async()=>({...person,accountScope:"SCHOOL:abc",googleId:"google"})}};
 await assert.rejects(google.find(school,id),e=>e.status===403);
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
 await assert.rejects(google.find({student:{findUnique:async()=>({...account,accountScope:"SCHOOL:abc"})}},identity),e=>e.status===403&&!e.message.includes("foi excluída"));
});
