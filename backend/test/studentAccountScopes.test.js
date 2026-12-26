const test=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const scopes=require("../src/services/StudentAccountScopes");
const password="testing-unique-password";
const otherPassword="other-password";
function mock(rows,schools,memberships){
 const grants=new Map();
 const db={
 student:{findMany:async ({where})=>{
  if(where.role==="INSTITUTION")return schools.filter(s=>s.institutionCode===where.institutionCode.equals);
  return rows.filter(r=>r.email===where.email.equals&&r.role==="STUDENT"&&(typeof where.accountScope==="string"?r.accountScope===where.accountScope:r.accountScope!==where.accountScope?.not));
 },findFirst:async ({where})=>schools.find(s=>s.id===where.id)||null},
 institutionMembershipRequest:{findFirst:async ({where})=>memberships.find(m=>m.studentId===where.studentId&&m.institutionId===where.institutionId&&m.status===where.status)||null},
 studentLoginGrant:{create:async ({data})=>grants.set(data.tokenHash,data),findUnique:async ({where})=>{
  const r=grants.get(where.tokenHash);return r?{...r,student:rows.find(s=>s.id===r.studentId)}:null;
 },deleteMany:async ({where})=>({count:grants.delete(where.tokenHash)?1:0})},
 $transaction:async fn=>fn(db)
 };
 return {db,grants};
}
async function fixture(){
 const a={id:"school-id-a",name:"School A",institutionCode:"school-a",role:"INSTITUTION",status:"ACTIVE",deletedAt:null};
 const b={...a,id:"school-id-b",name:"School B",institutionCode:"school-b"};
 const base={email:"multi@example.invalid",role:"STUDENT",status:"ACTIVE",deletedAt:null,passwordHash:await bcrypt.hash(password,4)};
 const personal={...base,id:"personal-id",accountScope:scopes.PERSONAL,studentType:"INDIVIDUAL",institutionCode:null};
 const schoolA={...base,id:"a-id",accountScope:scopes.schoolScope(a.id),studentType:"INSTITUTIONAL",institutionCode:a.institutionCode};
 const schoolB={...base,id:"b-id",accountScope:scopes.schoolScope(b.id),studentType:"INSTITUTIONAL",institutionCode:b.institutionCode,passwordHash:await bcrypt.hash(otherPassword,4)};
 const rows=[personal,schoolA,schoolB];
 const memberships=[{studentId:schoolA.id,institutionId:a.id,status:"APPROVED"},{studentId:schoolB.id,institutionId:b.id,status:"APPROVED"}];
 return {...mock(rows,[a,b],memberships),rows,a,b,personal,schoolA,schoolB};
}
test("same email allows separate realms, rejects duplicates and unmatched credentials",async()=>{
 const {db,a,personal}=await fixture();
 await assert.rejects(scopes.assertSignupAllowed(db,personal.email,scopes.PERSONAL,password),{statusCode:409});
 await assert.rejects(scopes.assertSignupAllowed(db,personal.email,scopes.schoolScope(a.id),password),{statusCode:409});
 await assert.rejects(scopes.assertSignupAllowed(db,personal.email,scopes.schoolScope("new-school"),"wrong"),{statusCode:409});
 await scopes.assertSignupAllowed(db,personal.email,scopes.schoolScope("new-school"),password);
});
test("choices include only authenticated profiles; redeem is one-use and tenant-bound",async()=>{
 const {db,rows,a,b,personal,schoolA}=await fixture();
 const matches=await scopes.matchingCredentials(rows,password);
 assert.deepEqual(matches.map(s=>s.id),[personal.id,schoolA.id]);
 const options=await scopes.issueChoiceGrants(db,matches);
 assert.equal(options.length,2);
 const individual=options.find(o=>o.type==="individual"),school=options.find(o=>o.type==="institution");
 await assert.rejects(scopes.redeemChoiceGrant(db,school.grant,b.institutionCode),{statusCode:401});
 await assert.rejects(scopes.redeemChoiceGrant(db,school.grant,null),{statusCode:401});
 await assert.rejects(scopes.redeemChoiceGrant(db,individual.grant,a.institutionCode),{statusCode:401});
 assert.equal((await scopes.redeemChoiceGrant(db,individual.grant,null)).id,personal.id);
 const attempts=await Promise.allSettled([scopes.redeemChoiceGrant(db,school.grant,a.institutionCode),scopes.redeemChoiceGrant(db,school.grant,a.institutionCode)]);
 assert.equal(attempts.filter(x=>x.status==="fulfilled").length,1);
 assert.equal(attempts.find(x=>x.status==="fulfilled").value.id,schoolA.id);
});
test("stable school scope follows renamed slug and password changes invalidate old grant",async()=>{
 const {db,a,schoolA}=await fixture();
 const [old]=await scopes.issueChoiceGrants(db,[schoolA]);
 a.institutionCode="new-slug";schoolA.institutionCode="new-slug";
 assert.equal((await scopes.redeemChoiceGrant(db,old.grant,"new-slug")).id,schoolA.id);
 const [grant]=await scopes.issueChoiceGrants(db,[schoolA]);
 schoolA.passwordHash=await bcrypt.hash(otherPassword,4);
 await assert.rejects(scopes.redeemChoiceGrant(db,grant.grant,"new-slug"),{statusCode:401});
});

test("direct tenant login only offers its own candidate even when emails coincide",async()=>{
 const {db,a,b,personal,schoolA,schoolB}=await fixture();
 const central=await scopes.loginCandidates(db,personal.email,null);
 assert.equal(central.rows.length,3);
 const first=await scopes.loginCandidates(db,personal.email,a.institutionCode);
 assert.deepEqual(first.rows.map(r=>r.id),[schoolA.id]);
 assert.equal((await scopes.matchingCredentials(first.rows,otherPassword)).length,0);
 const second=await scopes.loginCandidates(db,personal.email,b.institutionCode);
 assert.deepEqual(second.rows.map(r=>r.id),[schoolB.id]);
 assert.equal((await scopes.matchingCredentials(second.rows,password)).length,0);
 assert.equal((await scopes.matchingCredentials(second.rows,otherPassword))[0].id,schoolB.id);
 assert.deepEqual((await scopes.loginCandidates(db,personal.email,"unknown")).rows,[]);
});

test("personal account can discover each school profile without exposing credentials or school data",async()=>{
 const {personal,a,b,schoolA,schoolB}=await fixture();
 const unrelated={...schoolA,id:"other-person",email:"other@example.invalid"};
 let query;
 const schoolBPending={...schoolB,institutionCode:null};
 const db={
   student:{findMany:async ({where,select})=>{
     if(where.role==="INSTITUTION")return [a,b].filter(s=>where.id.in.includes(s.id));
     query={where,select};return [personal,schoolA,schoolBPending,unrelated].filter(s=>s.email===where.email.equals&&s.accountScope.startsWith(where.accountScope.startsWith));
   }},
   institutionMembershipRequest:{findMany:async ({where})=>[
     {studentId:schoolA.id,institutionId:a.id,status:"APPROVED"},
     {studentId:schoolB.id,institutionId:b.id,status:"PENDING"},
     {studentId:unrelated.id,institutionId:a.id,status:"APPROVED"}
    ].filter(m=>where.studentId.in.includes(m.studentId)&&where.institutionId.in.includes(m.institutionId))}
 };
 const accounts=await scopes.institutionAccounts(db,personal);
 assert.deepEqual(accounts,[{name:a.name,code:a.institutionCode,status:"APPROVED"},{name:b.name,code:b.institutionCode,status:"PENDING"}]);
 assert.equal(query.where.email.equals,personal.email);
 assert.equal(query.select.passwordHash,undefined);
 await assert.rejects(scopes.institutionAccounts(db,schoolA),{statusCode:403});
 await assert.rejects(scopes.institutionAccounts(db,{...personal,status:"SUSPENDED"}),{statusCode:403});
});

test("authenticated personal session opens only its verified institutional profile through a one-use tenant grant",async()=>{
 const {personal,schoolA,a,b}=await fixture();
 const own={...personal,emailVerifiedAt:new Date(),googleId:"google-id"};
 const target={...schoolA,emailVerifiedAt:new Date(),passwordHash:"distinct-existing-hash"};
 const grants=new Map();
 const db={
  $transaction:async fn=>fn(db),
  student:{
   findUnique:async({where})=>where.id===own.id?own:null,
   findMany:async({where})=>where.role==="INSTITUTION"&&where.institutionCode.equals===a.institutionCode?[a]:[],
   findFirst:async({where})=>where.role==="INSTITUTION"&&where.id===a.id?a:where.role==="STUDENT"&&where.accountScope===target.accountScope&&where.email.equals===own.email?target:null,
  },
  institutionMembershipRequest:{findFirst:async({where})=>where.studentId===target.id&&where.institutionId===a.id&&where.status==="APPROVED"?{id:"membership"}:null},
  studentLoginGrant:{create:async({data})=>grants.set(data.tokenHash,data),findUnique:async({where})=>{const r=grants.get(where.tokenHash);return r?{...r,student:target}:null;},deleteMany:async({where})=>({count:grants.delete(where.tokenHash)?1:0})}
 };
 const choice=await scopes.institutionSessionGrant(db,own,{code:a.institutionCode});
 assert.equal(choice.schoolCode,a.institutionCode);
 assert.equal(choice.type,"institution");
 assert.ok([...grants.values()][0].expiresAt.getTime()-Date.now()<=90000);
 await assert.rejects(scopes.redeemChoiceGrant(db,choice.grant,null),{statusCode:401});
 await assert.rejects(scopes.redeemChoiceGrant(db,choice.grant,b.institutionCode),{statusCode:401});
 assert.equal((await scopes.redeemChoiceGrant(db,choice.grant,a.institutionCode)).id,target.id);
 await assert.rejects(scopes.redeemChoiceGrant(db,choice.grant,a.institutionCode),{statusCode:401});
 target.emailVerifiedAt=null;
 await assert.rejects(scopes.institutionSessionGrant(db,own,{code:a.institutionCode}),{statusCode:409});
 target.passwordHash=own.passwordHash;
 assert.equal((await scopes.institutionSessionGrant(db,own,{code:a.institutionCode})).schoolCode,a.institutionCode);
 await assert.rejects(scopes.institutionSessionGrant(db,target,{code:a.institutionCode}),{statusCode:403});
 target.status="SUSPENDED";
 await assert.rejects(scopes.institutionSessionGrant(db,own,{code:a.institutionCode}),{statusCode:403});
});
