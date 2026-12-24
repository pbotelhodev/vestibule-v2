const test=require("node:test");
const assert=require("node:assert/strict");
const bcrypt=require("bcrypt");
const service=require("../src/services/StaffManagementService");
const dbTx=tx=>({$transaction:async (fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(tx);}});
const student={id:"target",name:"Test",email:"test@example.invalid",role:"STUDENT",planActive:"FREE",planExpiresAt:null,status:"ACTIVE"};
const secureSelect=q=>assert.equal(q.select.passwordHash,undefined,"never return hashes");
test("role guards enforce distinct administrative and commercial scopes",async()=>{
  const router=require("../src/routes/StaffManagementRoute");
  for(const layer of router.stack.filter(l=>l.route)){
    const path=layer.route.path;
    const gate=layer.route.stack[0].handle;
    const allowed=path==="/overview"?["ADMIN","SALES","AFFILIATE","CONTENT"]:path==="/sales"?["SALES","AFFILIATE"]:(path.startsWith("/institutions")||path.startsWith("/leads"))?["ADMIN","SALES"]:["ADMIN"];
    for(const role of [null,"ADMIN","SALES","AFFILIATE","CONTENT"]){
      for(const active of [true,false]){
        let status,nextCalled=false;
        await gate({staff:role?{role,active}:null,user:{id:"actor"}},{status:s=>{status=s;return {json(){}};}},()=>{nextCalled=true;});
        assert.equal(nextCalled,Boolean(active&&allowed.includes(role)),path);
        if(!nextCalled)assert.equal(status,403);
      }
    }
    let status;
    await gate({staff:{role:"ADMIN",active:true}},{status:s=>{status=s;return {json(){}};}},()=>{assert.fail("identity required");});
    assert.equal(status,403);
  }
});
test("bound pagination and forbid permanent deletion and sensitive changes",async()=>{
  assert.throws(()=>service.pagination({pageSize:"101"}),{status:400});
  assert.equal(service.pagination({page:3,pageSize:10}).skip,20);
  await assert.rejects(()=>service.updateUser({},"actor","actor",{status:"SUSPENDED"}),{status:403});
  await assert.rejects(()=>service.updateUser({},"actor","target",{role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateUser({},"actor","target",{password:"notAllowed"}),{status:400});
  const db=dbTx({student:{findUnique:async()=>student},staffAccess:{findUnique:async()=>({studentId:"target"})}});
  await assert.rejects(()=>service.updateUser(db,"actor","target",{status:"SUSPENDED"}),{status:403});
  await assert.rejects(()=>service.updateUser(db,"actor","target",{status:"DELETED"}),{status:400});
});
test("admin can create student but cannot set privilege or payment credit",async()=>{
  let created,audit;
  const db=dbTx({student:{create:async q=>{secureSelect(q);created=q.data;return {id:"new",name:q.data.name,email:q.data.email,planActive:q.data.planActive,status:q.data.status};}},staffAudit:{create:async q=>{audit=q.data;}}});
  await assert.rejects(()=>service.createUser(db,"actor",{name:"Student",email:"test@example.invalid",password:"testpass",role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.createUser(db,"actor",{name:"Student",email:"test@example.invalid",password:"abc"}),{status:400});
  const result=await service.createUser(db,"actor",{name:"  New   Student  ",email:"NEW@example.invalid",password:"valid-password",nickname:"Example",phone:"(11) 99999-9999",planActive:"PRO",planExpiresAt:"2027-02-01T03:00:00.000Z"});
  assert.equal(created.name,"New Student");
  assert.equal(created.email,"new@example.invalid");
  assert.equal(created.phone,"11999999999");
  assert.equal(created.role,"STUDENT");
  assert.equal(created.planPaidCents,null);
  assert.ok(await bcrypt.compare("valid-password",created.passwordHash));
  assert.equal(result.passwordHash,undefined);
  assert.equal(audit.action,"CREATE_USER");
  assert.ok(!JSON.stringify(audit).includes(created.passwordHash));
});
test("manual subscription changes are audited and never manufacture paid credit",async()=>{
  let saved,audit;
  const db=dbTx({
    student:{findUnique:async q=>{secureSelect(q);return student;},update:async q=>{saved=q.data;secureSelect(q);return {...student,...q.data};}},
    staffAccess:{findUnique:async()=>null},
    staffAudit:{create:async q=>{audit=q.data;}},
  });
  const result=await service.updateUser(db,"actor","target",{planActive:"PREMIUM",planExpiresAt:"2027-02-01T03:00:00.000Z"});
  assert.equal(result.planActive,"PREMIUM");
  assert.equal(saved.planPaidCents,null);
  assert.equal(saved.planStartedAt,null);
  assert.equal(audit.actorStudentId,"actor");
  assert.equal(audit.details.before.planActive,"FREE");
  assert.equal(audit.details.after.planActive,"PREMIUM");
});
test("edit profile resets verification and student sessions after email change",async()=>{
  let saved,audit,revoked;
  const db=dbTx({student:{findUnique:async()=>student,update:async q=>{secureSelect(q);saved=q.data;return {...student,...q.data};}},staffAccess:{findUnique:async()=>null},studentSession:{deleteMany:async q=>{revoked=q.where;}},staffAudit:{create:async q=>{audit=q.data;}}});
  const result=await service.updateUser(db,"actor","target",{name:"New Name",nickname:"New alias",email:"NEW@EXAMPLE.INVALID",phone:"(38) 99999-9999"});
  assert.equal(result.email,"new@example.invalid");
  assert.equal(saved.emailVerifiedAt,null);
  assert.deepEqual(revoked,{studentId:"target"});
  assert.deepEqual(audit.details.fields,["name","nickname","email","phone"]);
  assert.equal(audit.details.before.email,undefined);
  assert.equal(audit.details.after.phone,undefined);
});
test("staff collaborators cannot promote or revoke admin; affiliate codes and commissions normalized",async()=>{
  await assert.rejects(()=>service.grantCollaborator({},"actor",{email:"test@example.invalid",role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(dbTx({staffAccess:{findUnique:async()=>({role:"ADMIN"})}}),"actor","admin",{active:false}),{status:403});
  let created,audit;
  const db=dbTx({student:{findUnique:async()=>student},staffAccess:{findUnique:async()=>null,create:async q=>{secureSelect(q);created=q.data;return {studentId:q.data.studentId,role:q.data.role,active:true,promoCode:q.data.promoCode,commissionBps:q.data.commissionBps};}},staffAudit:{create:async q=>{audit=q.data;}}});
  for(const commissionBps of [-1,10001,10.5,"1000"]){
    await assert.rejects(()=>service.grantCollaborator(db,"actor",{email:"test@example.invalid",username:"seller-1",password:"secure-password",role:"AFFILIATE",commissionBps}),{status:400});
  }
  await assert.rejects(()=>service.grantCollaborator(db,"actor",{email:"test@example.invalid",role:"SALES",promoCode:"x"}),{status:400});
  const result=await service.grantCollaborator(db,"actor",{email:"test@example.invalid",username:"  SELLER-1 ",password:"secure-password",role:"AFFILIATE",promoCode:" x ",commissionBps:1250});
  assert.equal(created.promoCode,"X");
  assert.equal(created.role,"AFFILIATE");
  assert.equal(created.username,"seller-1");
  assert.equal(created.commissionBps,1250);
  assert.ok(await bcrypt.compare("secure-password",created.passwordHash));
  assert.equal(result.passwordHash,undefined);
  assert.equal(audit.action,"GRANT_STAFF");
  assert.ok(!JSON.stringify(audit).includes(created.passwordHash));
});
test("staff-only account has no student login and no inherited password",async()=>{
  let backing,grant;
  const db=dbTx({student:{create:async q=>{backing=q.data;return {id:"staff-only",role:"STUDENT",status:"ACTIVE"};}},staffAccess:{findUnique:async()=>null,create:async q=>{grant=q.data;secureSelect(q);return {role:q.data.role};}},staffAudit:{create:async()=>{}}});
  await service.grantCollaborator(db,"actor",{name:"Content person",username:"content_1",password:"secure-password",role:"CONTENT"});
  assert.equal(backing.passwordHash,null);
  assert.equal(backing.email,"content_1@staff.vestibule.invalid");
  assert.equal(grant.role,"CONTENT");
  assert.equal(grant.promoCode,null);
  assert.equal(grant.commissionBps,0);
  assert.ok(await bcrypt.compare("secure-password",grant.passwordHash));
});
test("content cannot get commissions and admin-only roles cannot be assigned",async()=>{
  const credentials={name:"New Staff",username:"content-1",password:"some-password"};
  await assert.rejects(()=>service.grantCollaborator({},"actor",{...credentials,role:"CONTENT",promoCode:"TEST"}),{status:400});
  await assert.rejects(()=>service.grantCollaborator({},"actor",{...credentials,role:"CONTENT",commissionBps:100}),{status:400});
  const db=dbTx({staffAccess:{findUnique:async()=>({role:"SALES",active:true,username:"seller",passwordHash:"old",promoCode:"SALE",commissionBps:100})}});
  await assert.rejects(()=>service.updateCollaborator(db,"actor","target",{role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(db,"actor","target",{role:"CONTENT",commissionBps:200}),{status:400});
});
test("staff update changes commission and safely revokes sessions on credentials/revocation",async()=>{
  const previous={role:"SALES",active:true,username:"seller",passwordHash:"oldhash",promoCode:"SALE",commissionBps:500};
  let saved,audit,revoked;
  const db=dbTx({staffAccess:{findUnique:async()=>previous,update:async q=>{saved=q.data;secureSelect(q);return {...previous,...q.data,passwordHash:undefined};}},staffSession:{deleteMany:async q=>{revoked=q.where;}},staffAudit:{create:async q=>{audit=q.data;}}});
  await service.updateCollaborator(db,"actor","target",{commissionBps:1500});
  assert.equal(saved.commissionBps,1500);
  assert.equal(revoked,undefined);
  await service.updateCollaborator(db,"actor","target",{username:"new-seller",password:"new-pass-123",active:false});
  assert.ok(await bcrypt.compare("new-pass-123",saved.passwordHash));
  assert.deepEqual(revoked,{studentId:"target"});
  assert.equal(audit.details.passwordChanged,true);
  assert.equal(audit.details.before.passwordHash,undefined);
  assert.equal(audit.details.after.passwordHash,undefined);
});
test("collaborators filter and search by role and username",async()=>{
  let where;
  const db={staffAccess:{findMany:async q=>{where=q.where;secureSelect(q);return [];},count:async()=>0}};
  await service.collaborators(db,{role:"AFFILIATE",search:"test",page:"2"});
  assert.equal(where.role,"AFFILIATE");
  assert.ok(where.OR.some(o=>o.username?.contains==="test"));
  assert.throws(()=>service.collaborators(db,{role:"UNAUTHORIZED"}),{status:400});
});
test("institution creation checks duplicate codes and does not issue credentials",async()=>{
  let created;
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>{created=q.data;secureSelect(q);return {...q.data,id:"new"};}},staffAudit:{create:async()=>{}}});
  const result=await service.createInstitution(db,"actor",{name:"School",email:"school@example.invalid",institutionCode:"school-1"});
  assert.equal(result.institutionCode,"SCHOOL-1");
  assert.equal(result.role,"INSTITUTION");
  assert.equal(created.passwordHash,undefined);
});
test("institution update preserves existing student links and audits changes",async()=>{
  let updated;
  const record={id:"inst",role:"INSTITUTION",institutionCode:"OLD",status:"ACTIVE"};
  const tx={student:{findUnique:async()=>record,count:async()=>2,update:async q=>{updated=q.data;return {...record,...q.data};}},staffAudit:{create:async()=>{}}};
  const db=dbTx(tx);
  await assert.rejects(()=>service.updateInstitution(db,"actor","inst",{institutionCode:"NEW1"}),{status:409});
  await service.updateInstitution(db,"actor","inst",{name:"Institution name"});
  assert.equal(updated.name,"Institution name");
});
test("role overview exposes only its scoped figures; affiliate sees only own coupon",async()=>{
  assert.deepEqual(await service.overview({student:{count:async()=>3},enterpriseLead:{count:async()=>5}},{role:"SALES",promoCode:"TEST"}),{role:"SALES",code:"TEST",commissionBps:0,totals:{institutions:3,leads:5}});
  assert.deepEqual(await service.overview({}, {role:"AFFILIATE",promoCode:"TEST",commissionBps:1000}),{role:"AFFILIATE",code:"TEST",commissionBps:1000});
  assert.deepEqual(service.sales({role:"SALES",promoCode:"TEST",active:true}),{code:"TEST",active:true,commissionBps:0});
  assert.deepEqual(await service.overview({simulation:{count:async q=>q?2:5}},{role:"CONTENT"}),{role:"CONTENT",totals:{simulations:5,published:2}});
});
test("attempt list calculates genuine scores without exposing raw answers",async()=>{
  const db={attempt:{findMany:async()=>[{id:"a",studentId:"target",answers:[{alternative:{isCorrect:true}},{alternative:null}]}],count:async()=>1},student:{findMany:async q=>{assert.deepEqual(q.select,{id:true,name:true,email:true});return [{id:"target",name:"Test",email:"test@example.invalid"}];}}};
  const r=await service.attempts(db,{});
  assert.equal(r.items[0].totalCorrect,1);assert.equal(r.items[0].accuracy,50);assert.equal(r.items[0].answers,undefined);
});
