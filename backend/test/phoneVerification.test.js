const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/PhoneVerificationService");
const key="unit-test-only-unused-secret-at-least-32chars",now=new Date("2026-12-26T12:00:00Z");
function fixture(){
 const rows=[],ownership=new Map(),students=new Map([["old",{id:"old",phone:"38999990000",email:"old@example.invalid",emailVerifiedAt:now}],["new",{id:"new",phone:null,email:"new@example.invalid",emailVerifiedAt:now}]]);
 const matches=(r,w)=>Object.entries(w).every(([k,v])=>k==="OR"?v.some(x=>matches(r,x)):v&&typeof v==="object"&&!(v instanceof Date)?("gte" in v?r[k]>=v.gte:"gt" in v?r[k]>v.gt:"lt" in v?r[k]<v.lt:"not" in v?r[k]!==v.not:true):r[k]===v);
 const apply=(r,d)=>Object.entries(d).forEach(([k,v])=>{r[k]=v&&typeof v==="object"&&"increment" in v?r[k]+v.increment:v});
 const challenges={
  count:async({where})=>rows.filter(r=>matches(r,where)).length,
  findFirst:async({where})=>rows.find(r=>matches(r,where)),
  findUnique:async({where})=>rows.find(r=>matches(r,where)),
  create:async({data})=>{const r={attempts:0,verifiedAt:null,proofHash:null,consumedAt:null,...data};rows.push(r);return r},
  updateMany:async({where,data})=>{const m=rows.filter(r=>matches(r,where));m.forEach(r=>apply(r,data));return {count:m.length};},
  update:async({where,data})=>{const r=rows.find(x=>matches(x,where));apply(r,data);return r}
 };
 const owners={
  findUnique:async({where})=>where.phone?ownership.get(where.phone):[...ownership.values()].find(x=>matches(x,where.ownerKind_ownerId)),
  deleteMany:async({where})=>{let count=0;for(const [k,v] of ownership){if(matches(v,where)){ownership.delete(k);count++}}return {count}},
  upsert:async({where,create,update})=>{let r=ownership.get(where.phone);if(r)apply(r,update);else {r=create;ownership.set(where.phone,r)}return r},
 };
 const tx={phoneVerificationChallenge:challenges,verifiedPhoneOwnership:owners,institutionMembershipRequest:{findFirst:async({where})=>students.get(where.studentId)?.approved&&where.status==="APPROVED"?{id:"membership"}:null},student:{findMany:async({where})=>where.role==="INSTITUTION"?[...students.values()].filter(r=>r.role==="INSTITUTION"&&r.institutionCode===where.institutionCode.equals):[...students.values()].filter(r=>r.role==="STUDENT"&&r.email===where.email.equals),findFirst:async({where})=>students.get(where.id),update:async({where,data})=>{const r=students.get(where.id);apply(r,data);return r},updateMany:async({where,data})=>{const r=students.get(where.id);if(r&&matches(r,where)){apply(r,data);return {count:1}}return {count:0}}}};
 return {...tx,$transaction:async fn=>fn(tx),rows,ownership,students};
}
test("number normalization and signup binding",()=>{
 assert.equal(svc.normalizePhone("(38) 99999-0000"),"+5538999990000");
 assert.equal(svc.normalizePhone("+1 415 555 0100"),"+14155550100");
 assert.throws(()=>svc.normalizePhone("abc"),{status:400});
 assert.notEqual(svc.signupBinding("a@example.invalid","PERSONAL").id,svc.signupBinding("a@example.invalid","SCHOOL:a").id);
});
test("OTP hashed, cooldown, 5 wrong guesses stored, expired/incorrect rejected",async()=>{
 const db=fixture(),binding=svc.signupBinding("a@example.invalid","PERSONAL");let sms;
 const r=await svc.start(db,binding,"38999990000",{key,now,send:async(phone,code)=>{sms={phone,code}}});
 assert.equal(sms.phone,"+5538999990000");assert.equal(String(sms.code).length,6);assert.notEqual(db.rows[0].codeHash,sms.code);
 await assert.rejects(()=>svc.start(db,binding,"38999990000",{key,now,send:async()=>{}}),{status:429});
 const wrong=sms.code==="000000"?"111111":"000000";
 for(let i=0;i<5;i++)await assert.rejects(()=>svc.verifyCode(db,binding,{challengeId:r.challengeId,code:wrong},{key,now}),{status:400});
 assert.equal(db.rows[0].attempts,5);
 await assert.rejects(()=>svc.verifyCode(db,binding,{challengeId:r.challengeId,code:sms.code},{key,now}),{status:400});
});
test("verified signup proof bound to identity, one use and not reusable",async()=>{
 const db=fixture(),binding=svc.signupBinding("a@example.invalid","PERSONAL");let code;
 const r=await svc.start(db,binding,"38999990000",{key,now,send:async(_,x)=>{code=x}});
 const v=await svc.verifyCode(db,binding,{challengeId:r.challengeId,code},{key,now});
 await assert.rejects(()=>svc.redeemProof(db,svc.signupBinding("b@example.invalid","PERSONAL"),v.proof,now),{status:400});
 assert.equal(await svc.redeemProof(db,binding,v.proof,now),"+5538999990000");
 await assert.rejects(()=>svc.redeemProof(db,binding,v.proof,now),{status:400});
});
test("recycled number revokes prior verification atomically, preserves account and notifies verified email",async()=>{
 const db=fixture(),kind=svc.owner("STUDENT","new"),phone="+5538999990000";let code,notified;
 db.ownership.set(phone,{phone,ownerKind:"STUDENT",ownerId:"old",verifiedAt:now});
 const r=await svc.start(db,kind,phone,{key,now,send:async(_,x)=>{code=x}});
 const verified=await svc.verifyCode(db,kind,{challengeId:r.challengeId,code},{key,now});
 const result=await svc.confirmOwner(db,kind,verified.proof,{now,notify:async x=>{notified=x}});
 assert.equal(result.verified,true);assert.equal(db.ownership.get(phone).ownerId,"new");
 assert.equal(db.students.get("old").phone,null);assert.equal(db.students.get("old").email,"old@example.invalid");
 assert.equal(notified,"old@example.invalid");
 assert.equal((await svc.status(db,svc.owner("STUDENT","old"))).verified,false);
 assert.equal((await svc.status(db,kind)).verified,true);
 await assert.rejects(()=>svc.preventDirectChange(db,"STUDENT","old","38999990000","38988880000"),{status:409});
});

test("trial Verify is opt-in, profile and destination allowlisted, never requires public signup OTP",async()=>{
 const keys={TWILIO_VERIFY_TRIAL_MODE:"true",TWILIO_ACCOUNT_SID:"AC"+"a".repeat(32),TWILIO_AUTH_TOKEN:"fake",TWILIO_VERIFY_SERVICE_SID:"VA"+"b".repeat(32),TWILIO_VERIFY_TRIAL_STUDENT_IDS:"new",TWILIO_VERIFY_TRIAL_NUMBERS:"+5538999990000",PHONE_OTP_SECRET:key};
 const previous=Object.fromEntries(Object.keys(keys).map(k=>[k,process.env[k]])),originalFetch=global.fetch;
 Object.assign(process.env,keys);const calls=[],phone="+5538999990000",sid="VE"+"c".repeat(32),actor=svc.owner("STUDENT","new"),db=fixture();
 global.fetch=async(url,options)=>{calls.push({url,body:options.body});const check=url.endsWith("/VerificationCheck");return{ok:true,json:async()=>({sid,service_sid:keys.TWILIO_VERIFY_SERVICE_SID,to:phone,status:check&&options.body.get("Code")==="123456"?"approved":"pending",valid:check&&options.body.get("Code")==="123456"})};};
 try{
 assert.equal(svc.smsReady(),false);
 assert.equal((await svc.status(db,actor)).available,true);
 assert.equal((await svc.status(db,svc.owner("STUDENT","old"))).available,false);
 await assert.rejects(()=>svc.start(db,svc.owner("STUDENT","old"),phone),{status:503});
 await assert.rejects(()=>svc.start(db,actor,"+5538999999999"),{status:403});
 await assert.rejects(()=>svc.start(db,svc.signupBinding("a@example.invalid","PERSONAL"),phone),{status:503});
 assert.equal(calls.length,0);
 const r=await svc.start(db,actor,phone);assert.equal(calls.length,1);
 assert.equal(calls[0].body.get("Channel"),"sms");
 assert.equal(calls[0].body.get("To"),phone);
 assert.equal(db.rows[0].codeHash,"twilio-verify:"+sid);
 await assert.rejects(()=>svc.verifyCode(db,svc.owner("STUDENT","old"),{challengeId:r.challengeId,code:"123456"}),{status:400});
 assert.equal(calls.length,1);
 await assert.rejects(()=>svc.verifyCode(db,actor,{challengeId:r.challengeId,code:"000000"}),{status:400});
 assert.equal(db.rows[0].attempts,1);
 const v=await svc.verifyCode(db,actor,{challengeId:r.challengeId,code:"123456"});assert.equal(calls.at(-1).body.get("VerificationSid"),sid);
 assert.equal((await svc.confirmOwner(db,actor,v.proof)).verified,true);
 await assert.rejects(()=>svc.verifyCode(db,actor,{challengeId:r.challengeId,code:"123456"}),{status:400});
 }finally{global.fetch=originalFetch;for(const k of Object.keys(keys)){if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k]}}
});

function identityFixture(){
 const db=fixture(),base={role:"STUDENT",status:"ACTIVE",deletedAt:null,email:"new@example.invalid",emailVerifiedAt:now,googleId:null,passwordHash:"common",phone:null};
 Object.assign(db.students.get("new"),base,{accountScope:"PERSONAL",googleId:"g"});
 db.students.set("school",{...base,id:"school",accountScope:"SCHOOL:inst",institutionCode:"school-a",studentType:"INSTITUTIONAL",approved:true});
 db.students.set("inst",{id:"inst",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:"school-a"});
 db.students.set("pending",{...base,id:"pending",accountScope:"SCHOOL:pending",studentType:"INSTITUTIONAL",institutionCode:"pending-a",approved:false});
 db.students.set("pending-inst",{id:"pending",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,institutionCode:"pending-a"});
 db.students.set("unrelated",{...base,id:"unrelated",accountScope:"SCHOOL:inst",institutionCode:"school-a",studentType:"INSTITUTIONAL",approved:true,emailVerifiedAt:null,passwordHash:"different"});
 return db;
}
test("single OTP owner shares verified phone with approved same-identity profile and not unrelated or pending",async()=>{
 const db=identityFixture(),phone="+5538999990000";
 assert.equal(await svc.claim(db,svc.owner("STUDENT","new"),phone,now),null);
 assert.equal(db.ownership.size,1);assert.equal(db.ownership.get(phone).ownerId,"new");
 assert.equal(db.students.get("school").phone,"38999990000");
 assert.equal((await svc.status(db,svc.owner("STUDENT","school"))).verified,true);
 await assert.rejects(()=>svc.start(db,svc.owner("STUDENT","school"),phone,{key,now,send:async()=>assert.fail("must not send duplicate")}),{status:409});
 assert.equal((await svc.status(db,svc.owner("STUDENT","pending"))).verified,false);
 assert.equal((await svc.status(db,svc.owner("STUDENT","unrelated"))).verified,false);
 db.students.get("school").phone=null;
 assert.deepEqual(await svc.syncStudentPhone(db,"school"),{verified:true,phone:"38999990000"});
 assert.equal(db.students.get("school").phone,"38999990000");
 db.students.get("school").approved=false;
 assert.equal((await svc.status(db,svc.owner("STUDENT","school"))).verified,false);
});
test("same-identity new OTP rotates one ownership, unrelated OTP revokes verification and contacts throughout former group",async()=>{
 const db=identityFixture(),first="+5538999990000",next="+5539888880000";
 await svc.claim(db,svc.owner("STUDENT","new"),first,now);
 assert.equal(await svc.claim(db,svc.owner("STUDENT","school"),next,now),null);
 assert.equal(db.ownership.size,1);assert.equal(db.ownership.get(next).ownerId,"new");
 assert.equal(db.students.get("new").phone,"39888880000");
 assert.equal((await svc.status(db,svc.owner("STUDENT","new"))).verified,true);
 assert.equal(await svc.claim(db,svc.owner("STUDENT","old"),next,now),"new@example.invalid");
 assert.equal(db.students.get("new").phone,null);assert.equal(db.students.get("school").phone,null);
 assert.equal((await svc.status(db,svc.owner("STUDENT","school"))).verified,false);
 assert.equal(db.ownership.get(next).ownerId,"old");
});
test("school-only verified ownership migrates to newly available proven personal profile before school deactivation",async()=>{
 const db=identityFixture(),phone="+5538999990000",personal=db.students.get("new");db.students.delete("new");
 await svc.claim(db,svc.owner("STUDENT","school"),phone,now);
 assert.equal(db.ownership.get(phone).ownerId,"school");
 db.students.set("new",personal);
 assert.deepEqual(await svc.syncStudentPhone(db,"new"),{verified:true,phone:"38999990000"});
 assert.equal(db.ownership.get(phone).ownerId,"new");
 db.students.get("school").status="SUSPENDED";
 assert.equal((await svc.status(db,svc.owner("STUDENT","new"))).verified,true);
});