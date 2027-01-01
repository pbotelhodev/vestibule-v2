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
    const allowed=path==="/overview"?["ADMIN","SALES","AFFILIATE","CONTENT"]:path==="/sales"?["AFFILIATE"]:(path.startsWith("/institutions")||path.startsWith("/leads")||path.startsWith("/users"))?["ADMIN","SALES"]:["ADMIN"];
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
  const db=dbTx({student:{findFirst:async()=>student},staffAccess:{findUnique:async()=>({studentId:"target"})}});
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
    student:{findFirst:async q=>{secureSelect(q);return student;},update:async q=>{saved=q.data;secureSelect(q);return {...student,...q.data};}},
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
  const db=dbTx({student:{findFirst:async()=>student,update:async q=>{secureSelect(q);saved=q.data;return {...student,...q.data};}},staffAccess:{findUnique:async()=>null},studentSession:{deleteMany:async q=>{revoked=q.where;}},staffAudit:{create:async q=>{audit=q.data;}}});
  const result=await service.updateUser(db,"actor","target",{name:"New Name",nickname:"New alias",email:"NEW@EXAMPLE.INVALID"});
  assert.equal(result.email,"new@example.invalid");
  assert.equal(saved.emailVerifiedAt,null);
  assert.deepEqual(revoked,{studentId:"target"});
  assert.deepEqual(audit.details.fields,["name","nickname","email"]);
  assert.equal(audit.details.before.email,undefined);
  assert.equal(audit.details.after.phone,undefined);
});
test("staff collaborators cannot promote or revoke admin; affiliate codes and commissions normalized",async()=>{
  await assert.rejects(()=>service.grantCollaborator({},"actor",{email:"test@example.invalid",role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(dbTx({staffAccess:{findUnique:async()=>({role:"ADMIN"})}}),"actor","admin",{active:false}),{status:403});
  let created,audit;
  const db=dbTx({student:{findFirst:async()=>student},staffAccess:{findUnique:async()=>null,create:async q=>{secureSelect(q);created=q.data;return {studentId:q.data.studentId,role:q.data.role,active:true,promoCode:q.data.promoCode,commissionBps:q.data.commissionBps};}},staffAudit:{create:async q=>{audit=q.data;}}});
  for(const commissionBps of [-1,10001,10.5,"1000"]){
    await assert.rejects(()=>service.grantCollaborator(db,"actor",{email:"test@example.invalid",username:"seller-1",password:"secure-password",role:"AFFILIATE",commissionBps}),{status:400});
  }
  await assert.rejects(()=>service.grantCollaborator(db,"actor",{email:"test@example.invalid",role:"SALES",username:"sales-no-coupon",password:"secure-password",promoCode:"x"}),{status:400});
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
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>{backing=q.data;return {id:"staff-only",role:"STUDENT",status:"ACTIVE"};}},staffAccess:{findUnique:async()=>null,create:async q=>{grant=q.data;secureSelect(q);return {role:q.data.role};}},staffAudit:{create:async()=>{}}});
  await service.grantCollaborator(db,"actor",{name:"Content person",username:"content_1",password:"secure-password",role:"CONTENT"});
  assert.equal(backing.passwordHash,null);
  assert.equal(backing.email,"content_1@staff.vestibule.invalid");
  assert.equal(grant.role,"CONTENT");
  assert.equal(grant.promoCode,null);
  assert.equal(grant.commissionBps,0);
  assert.ok(await bcrypt.compare("secure-password",grant.passwordHash));
});
test("commercial and content cannot get commissions and admin-only roles cannot be assigned",async()=>{
  const credentials={name:"New Staff",username:"content-1",password:"some-password"};
  await assert.rejects(()=>service.grantCollaborator({},"actor",{...credentials,role:"CONTENT",promoCode:"TEST"}),{status:400});
  await assert.rejects(()=>service.grantCollaborator({},"actor",{...credentials,role:"CONTENT",commissionBps:100}),{status:400});
  const db=dbTx({staffAccess:{findUnique:async()=>({role:"AFFILIATE",active:true,username:"seller",passwordHash:"old",promoCode:"SALE",commissionBps:100})}});
  await assert.rejects(()=>service.updateCollaborator(db,"actor","target",{role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(db,"actor","target",{role:"CONTENT",commissionBps:200}),{status:400});
});
test("staff update changes commission and safely revokes sessions on credentials/revocation",async()=>{
  const previous={role:"AFFILIATE",active:true,username:"seller",passwordHash:"oldhash",promoCode:"SALE",commissionBps:500};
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
  assert.deepEqual(where.roles,{has:"AFFILIATE"});
  assert.ok(where.OR.some(o=>o.username?.contains==="test"));
  assert.throws(()=>service.collaborators(db,{role:"UNAUTHORIZED"}),{status:400});
});
test("institution creation checks duplicate codes and issues hashed temporary master credentials",async()=>{
  let created;
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>{created=q.data;secureSelect(q);return {...q.data,id:"new"};}},staffAudit:{create:async()=>{}}});
  const result=await service.createInstitution(db,"actor",{name:"School",email:"school@example.invalid",institutionCode:"school-1"});
  assert.equal(result.institutionCode,"school-1");
  assert.equal(result.role,"INSTITUTION");
  assert.equal(created.passwordHash,undefined);
  assert.deepEqual({...created.institutionTeam.create,passwordHash:undefined,temporaryPasswordExpiresAt:undefined},{name:"Conta master",email:"school@example.invalid",role:"ADMIN",isMaster:true,active:true,mustChangePassword:true,passwordHash:undefined,temporaryPasswordExpiresAt:undefined});assert.match(created.institutionTeam.create.passwordHash,/^\$2[aby]\$/);assert.ok(result.temporaryPassword);
  assert.ok(await require("bcrypt").compare(result.temporaryPassword,created.institutionTeam.create.passwordHash));
});
test("institution update atomically migrates all current student codes without touching IDs or historical data",async()=>{
 const record={id:"inst",role:"INSTITUTION",institutionCode:"old-school",status:"ACTIVE"};
 let updated,linked,sessions,audit;
 const tx={student:{findUnique:async()=>record,count:async()=>1,findFirst:async()=>null,
 updateMany:async q=>{linked=q;return {count:2};},update:async q=>{updated=q.data;return {...record,...q.data};}},
 institutionSession:{deleteMany:async q=>{sessions=q;}},staffAudit:{create:async q=>{audit=q.data;}}};
 const db=dbTx(tx);
 const renamed=await service.updateInstitution(db,"actor","inst",{institutionCode:"NEW1"});
 assert.equal(renamed.id,"inst");assert.equal(renamed.institutionCode,"new1");
 assert.deepEqual(linked,{where:{role:"STUDENT",institutionCode:{equals:"old-school",mode:"insensitive"}},data:{institutionCode:"new1"}});
 assert.deepEqual(updated,{institutionCode:"new1"});
 assert.deepEqual(sessions,{where:{member:{institutionId:"inst"}}});
 assert.equal(audit.details.migratedStudents,2);assert.equal(audit.details.previousInstitutionCode,"old-school");
 await service.updateInstitution(db,"actor","inst",{name:"Institution name"});assert.equal(updated.name,"Institution name");
 tx.student.findFirst=async()=>({id:"existing"});linked=null;
 await assert.rejects(()=>service.updateInstitution(db,"actor","inst",{institutionCode:"another"}),{status:409});assert.equal(linked,null);
 tx.student.findFirst=async()=>null;tx.student.count=async()=>2;
 await assert.rejects(()=>service.updateInstitution(db,"actor","inst",{institutionCode:"another"}),{status:409});assert.equal(linked,null);
});
test("role overview exposes only its scoped figures; affiliate sees only own coupon",async()=>{
  assert.deepEqual(await service.overview({$queryRaw:async()=>[{total:3}],student:{count:async()=>3},enterpriseLead:{count:async()=>5},supportTicket:{count:async()=>2}},{role:"SALES",studentId:"sales-owner",promoCode:"TEST"}),{role:"SALES",roles:["SALES"],totals:{institutions:3,leads:5,users:3,openSupport:2}});
  assert.deepEqual(await service.overview({}, {role:"AFFILIATE",promoCode:"TEST",commissionBps:1000}),{role:"AFFILIATE",roles:["AFFILIATE"],code:"TEST",commissionBps:1000});
  assert.throws(()=>service.sales({role:"SALES",promoCode:"TEST",active:true}),{status:403});
  assert.deepEqual(service.sales({role:"SALES",roles:["SALES","AFFILIATE"],promoCode:"TEST",active:true}),{code:"TEST",active:true,commissionBps:0});
  assert.deepEqual(await service.overview({simulation:{count:async q=>q?.where?.published?2:5}},{role:"CONTENT"}),{role:"CONTENT",roles:["CONTENT"],totals:{simulations:5,published:2}});
});
test("attempt list calculates genuine scores without exposing raw answers",async()=>{
  const db={attempt:{findMany:async()=>[{id:"a",studentId:"target",answers:[{alternative:{isCorrect:true}},{alternative:null}]}],count:async()=>1},student:{findMany:async q=>{assert.deepEqual(q.select,{id:true,name:true,email:true});return [{id:"target",name:"Test",email:"test@example.invalid"}];}}};
  const r=await service.attempts(db,{});
  assert.equal(r.items[0].totalCorrect,1);assert.equal(r.items[0].accuracy,50);assert.equal(r.items[0].answers,undefined);
});

test("commercial can create only active Free students; cannot mutate account privilege",async()=>{
  const credentials={name:"Student Sales",email:"sales-student@example.invalid",password:"test-password-123"};
  let saved;
  const db=dbTx({student:{create:async q=>{saved=q.data;secureSelect(q);return {id:"new",status:saved.status,planActive:saved.planActive};}},staffAudit:{create:async()=>{}}});
  for (const invalid of [{status:"SUSPENDED"},{status:"PENDING"},{planActive:"PREMIUM"},{planExpiresAt:"2027-02-01T03:00:00.000Z"},{role:"ADMIN"}]){
    await assert.rejects(()=>service.createUser(db,"sales",{...credentials,...invalid},"SALES"),e=>[400,403].includes(e.status));
  }
  const created=await service.createUser(db,"sales",credentials,"SALES");
  assert.equal(created.planActive,"FREE");
  assert.equal(created.status,"ACTIVE");
  assert.equal(saved.planExpiresAt,null);
  assert.ok(await bcrypt.compare(credentials.password,saved.passwordHash));
  await assert.rejects(()=>service.createUser(db,"affiliate",credentials,"AFFILIATE"),{status:403});
});
test("commercial student edits are limited to contact/profile; no changes to linked staff",async()=>{
  let saved,lookups=[];
  const db=dbTx({student:{findFirst:async q=>{lookups.push(q.where);return student;},update:async q=>{saved=q.data;secureSelect(q);return {...student,...saved};}},staffAccess:{findUnique:async()=>null},staffAudit:{create:async()=>{}}});
  for (const invalid of [{email:"other@example.invalid"},{password:"new-password"},{planActive:"PRO"},{status:"SUSPENDED"},{role:"ADMIN"},{planExpiresAt:null}]){
    await assert.rejects(()=>service.updateUser(db,"sales","target",invalid,"SALES"),e=>[400,403].includes(e.status));
  }
  await assert.rejects(()=>service.updateUser(db,"sales","target",{phone:"38999999999"},"SALES"),{status:409});
  const item=await service.updateUser(db,"sales","target",{name:"New name",nickname:"Alias"},"SALES");
  assert.equal(item.name,"New name");
  assert.equal(saved.phone,undefined);
  assert.equal(Object.keys(saved).length,2);
  assert.equal(lookups[0].role,"STUDENT");
  assert.ok(lookups[0].AND.some(where=>where.OR?.some(field=>field.staffAccess?.is===null)));
  const linked=dbTx({student:{findFirst:async()=>student},staffAccess:{findUnique:async()=>({studentId:"target"})}});
  await assert.rejects(()=>service.updateUser(linked,"sales","target",{name:"Not allowed"},"SALES"),{status:403});
});

test("admin removal preserves identity and commissions while revoking all staff sessions",async()=>{
  const current={studentId:"affiliate",role:"AFFILIATE",active:true,username:"seller",promoCode:"SALE",commissionBps:1000,removedAt:null};
  let saved,revoked,audit,updates=0;
  const db=dbTx({staffAccess:{findUnique:async()=>current,update:async q=>{saved=q.data;updates++;secureSelect(q);Object.assign(current,saved);return {...current};}},staffSession:{deleteMany:async q=>{revoked=q.where;}},staffAudit:{create:async q=>{audit=q.data;}}});
  const result=await service.removeCollaborator(db,"admin","affiliate");
  assert.equal(result.active,false);
  assert.ok(result.removedAt instanceof Date);
  assert.equal(result.promoCode,"SALE");
  assert.equal(result.commissionBps,1000);
  assert.deepEqual(Object.keys(saved).sort(),["active","removedAt"]);
  assert.deepEqual(revoked,{studentId:"affiliate"});
  assert.equal(audit.action,"REMOVE_STAFF");
  assert.equal(audit.targetId,"affiliate");
  assert.equal(audit.details.passwordHash,undefined);
  await service.removeCollaborator(db,"admin","affiliate");
  assert.equal(updates,1,"repeated removal is idempotent");
  await assert.rejects(()=>service.removeCollaborator({},"owner","owner"),{status:403});
  await assert.rejects(()=>service.removeCollaborator(dbTx({staffAccess:{findUnique:async()=>({role:"ADMIN"})}}),"actor","owner"),{status:403});
});
test("removed staff are excluded by default and can be explicitly listed",async()=>{
  let where;
  const db={staffAccess:{findMany:async q=>{where=q.where;secureSelect(q);return [];},count:async()=>0}};
  await service.collaborators(db,{role:"SALES"});
  assert.equal(where.removedAt,null);
  await service.collaborators(db,{removed:"true",role:"AFFILIATE",search:"seller"});
  assert.deepEqual(where.removedAt,{not:null});
  assert.deepEqual(where.roles,{has:"AFFILIATE"});
  assert.throws(()=>service.collaborators(db,{removed:"yes"}),{status:400});
});
test("restoration requires explicit restore flag and defaults to inactive, without removing historical values",async()=>{
  const former={role:"AFFILIATE",active:false,username:"seller",passwordHash:"hash",promoCode:"SALE",commissionBps:1500,removedAt:new Date()};
  let saved,audit,revoked;
  const db=dbTx({staffAccess:{findUnique:async()=>former,update:async q=>{saved=q.data;secureSelect(q);return {...former,...saved};}},staffSession:{deleteMany:async q=>{revoked=q.where;}},staffAudit:{create:async q=>{audit=q.data;}}});
  await assert.rejects(()=>service.updateCollaborator(db,"admin","target",{active:true}),{status:409});
  const restored=await service.updateCollaborator(db,"admin","target",{restore:true});
  assert.equal(restored.removedAt,null);
  assert.equal(restored.active,false);
  assert.equal(restored.commissionBps,1500);
  assert.equal(restored.promoCode,"SALE");
  assert.deepEqual(revoked,{studentId:"target"});
  assert.equal(audit.action,"RESTORE_STAFF");
  assert.equal(audit.details.before.passwordHash,undefined);
  const active=await service.updateCollaborator(db,"admin","target",{restore:true,active:true});
  assert.equal(active.active,true);
  const noCredentials=dbTx({staffAccess:{findUnique:async()=>({...former,username:null,passwordHash:null})}});
  await assert.rejects(()=>service.updateCollaborator(noCredentials,"admin","target",{restore:true,active:true}),{status:400});
});
test("grant of a removed username or linked identity instructs restoration",async()=>{
  const input={username:"seller",password:"test-password-123",role:"AFFILIATE",email:"test@example.invalid"};
  const duplicate=dbTx({staffAccess:{findUnique:async()=>({studentId:"former",removedAt:new Date()})}});
  await assert.rejects(()=>service.grantCollaborator(duplicate,"admin",input),e=>e.status===409&&/Restaure/.test(e.message));
  const backing=dbTx({student:{findFirst:async()=>({id:"former",role:"STUDENT",status:"ACTIVE"})},staffAccess:{findUnique:async q=>q.where.username?null:{removedAt:new Date()}}});
  await assert.rejects(()=>service.grantCollaborator(backing,"admin",input),e=>e.status===409&&/Restaure/.test(e.message));
});

test("multiple roles grant one identity, canonical order, automatic coupon with buyer discount suffix",async()=>{
  let saved,checked=[];
  const db=dbTx({student:{findFirst:async()=>student},staffAccess:{findUnique:async q=>{
    if(q.where.promoCode){checked.push(q.where.promoCode);return q.where.promoCode==="JUNINHO5"?{studentId:"existing"}:null}
    return null;
  },create:async q=>{saved=q.data;secureSelect(q);return {...saved,passwordHash:undefined};}},staffAudit:{create:async()=>{}}});
  const item=await service.grantCollaborator(db,"admin",{email:"test@example.invalid",username:"Juninho_",password:"valid-password",roles:["CONTENT","AFFILIATE","SALES"],commissionBps:1250});
  assert.equal(item.role,"SALES");
  assert.deepEqual(item.roles,["SALES","AFFILIATE","CONTENT"]);
  assert.deepEqual(checked,["JUNINHO5","JUNINHOA5"]);
  assert.equal(item.promoCode,"JUNINHOA5");
  assert.equal(saved.commissionBps,1250);
  await assert.rejects(()=>service.grantCollaborator(db,"admin",{email:"test@example.invalid",username:"admin2",password:"valid-password",roles:["ADMIN","CONTENT"]}),{status:400});
  await assert.rejects(()=>service.grantCollaborator(db,"admin",{email:"test@example.invalid",username:"nobody",password:"valid-password",roles:[]}),{status:400});
});
test("role set edits revoke staff session when secondary membership changes; existing coupon persists",async()=>{
  const before={role:"SALES",roles:["SALES","AFFILIATE"],active:true,username:"juninho",passwordHash:"hash",promoCode:"ORIGINAL",commissionBps:1000,removedAt:null};
  let saved,audit,revokes=0;
  const db=dbTx({staffAccess:{findUnique:async q=>(q.where.promoCode||q.where.legacyPromoCode)?null:before,update:async q=>{saved=q.data;secureSelect(q);return {...before,...saved};}},staffSession:{deleteMany:async()=>{revokes++;}},staffAudit:{create:async q=>{audit=q.data;}}});
  let item=await service.updateCollaborator(db,"admin","target",{roles:["CONTENT","SALES","AFFILIATE"]});
  assert.equal(item.role,"SALES");
  assert.deepEqual(item.roles,["SALES","AFFILIATE","CONTENT"]);
  assert.equal(item.promoCode,"ORIGINAL");
  assert.equal(revokes,1);
  assert.deepEqual(audit.details.after.roles,["SALES","AFFILIATE","CONTENT"]);
  item=await service.updateCollaborator(db,"admin","target",{commissionBps:1001});
  assert.equal(item.promoCode,"ORIGINAL");
  assert.equal(revokes,1);
  item=await service.updateCollaborator(db,"admin","target",{commissionBps:1001,promoCode:""});
  assert.equal(item.promoCode,"JUNINHO5");
  item=await service.updateCollaborator(db,"admin","target",{roles:["SALES","CONTENT"]});
  assert.equal(item.promoCode,null);
  assert.equal(item.commissionBps,0);
  assert.equal(revokes,2);
});
test("multi-role overview unions commercial and content metrics, and admin permission remains exclusive",async()=>{
  const db={$queryRaw:async()=>[{total:3}],student:{count:async()=>3},enterpriseLead:{count:async()=>2},supportTicket:{count:async()=>4},simulation:{count:async q=>q?.where?.published?7:8}};
  const result=await service.overview(db,{role:"SALES",studentId:"sales-owner",roles:["CONTENT","SALES","AFFILIATE"],promoCode:"ONE25",commissionBps:2500});
  assert.deepEqual(result.roles,["SALES","AFFILIATE","CONTENT"]);
  assert.deepEqual(result.totals,{users:3,institutions:3,leads:2,openSupport:4,simulations:8,published:7});
  assert.equal(result.code,"ONE25");
  await assert.rejects(()=>service.overview(db,{role:"ADMIN",roles:["ADMIN","SALES"]}),{status:403});
  await assert.rejects(()=>service.overview(db,{role:"ADMIN",roles:[]}),{status:403});
});
test("route gates authorize role membership without granting admin from scalar label or mixed admin set",async()=>{
  const router=require("../src/routes/StaffManagementRoute");
  const getGate=path=>router.stack.find(l=>l.route?.path===path).route.stack[0].handle;
  const invoke=(gate,staff)=>{let ok=false;gate({staff,user:{id:"id"}},{status:()=>({json(){}})},()=>{ok=true;});return ok;};
  assert.equal(invoke(getGate("/users"),{role:"CONTENT",roles:["CONTENT","SALES"],active:true}),true);
  assert.equal(invoke(getGate("/sales"),{role:"CONTENT",roles:["CONTENT","AFFILIATE"],active:true}),true);
  assert.equal(invoke(getGate("/collaborators"),{role:"ADMIN",roles:["CONTENT"],active:true}),false);
  assert.equal(invoke(getGate("/collaborators"),{role:"ADMIN",roles:["ADMIN","SALES"],active:true}),false);
  assert.equal(invoke(getGate("/users"),{role:"SALES",roles:[],active:true}),false);
});

test("commercial alone or with content cannot receive a code or commission; adding affiliate enables them",async()=>{
  const credentials={email:"test@example.invalid",username:"comercial-1",password:"valid-password"};
  let saved,checks=[];
  const db=dbTx({student:{findFirst:async()=>student},staffAccess:{findUnique:async q=>{if(q.where.promoCode)checks.push(q.where.promoCode);return null;},create:async q=>{saved=q.data;secureSelect(q);return {...saved,passwordHash:undefined};}},staffAudit:{create:async()=>{}}});
  for(const roles of [["SALES"],["CONTENT"],["SALES","CONTENT"]]){
    await assert.rejects(()=>service.grantCollaborator(db,"admin",{...credentials,roles,promoCode:"NOPE"}),{status:400});
    await assert.rejects(()=>service.grantCollaborator(db,"admin",{...credentials,roles,commissionBps:100}),{status:400});
    const created=await service.grantCollaborator(db,"admin",{...credentials,roles});
    assert.equal(created.promoCode,null);
    assert.equal(created.commissionBps,0);
  }
  assert.equal(checks.length,0,"no coupons are generated for non-affiliates");
  const mixed=await service.grantCollaborator(db,"admin",{...credentials,roles:["CONTENT","SALES","AFFILIATE"],commissionBps:1000});
  assert.equal(mixed.promoCode,"COMERCIAL15");
  assert.equal(mixed.commissionBps,1000);
  assert.deepEqual(mixed.roles,["SALES","AFFILIATE","CONTENT"]);
});
test("affiliate membership controls coupon changes while preserving other roles and revoking old sessions",async()=>{
  const before={role:"SALES",roles:["SALES","CONTENT"],active:true,username:"comercial",passwordHash:"hash",removedAt:null,promoCode:null,commissionBps:0};
  let saved,revokes=0;
  const db=dbTx({staffAccess:{findUnique:async q=>(q.where.promoCode||q.where.legacyPromoCode)?null:before,update:async q=>{saved=q.data;secureSelect(q);return {...before,...saved};}},staffSession:{deleteMany:async()=>{revokes++;}},staffAudit:{create:async()=>{}}});
  await assert.rejects(()=>service.updateCollaborator(db,"admin","target",{commissionBps:100}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(db,"admin","target",{promoCode:"NOPE"}),{status:400});
  const mixed=await service.updateCollaborator(db,"admin","target",{roles:["SALES","AFFILIATE","CONTENT"],commissionBps:725});
  assert.equal(mixed.role,"SALES");
  assert.equal(mixed.promoCode,"COMERCIAL5");
  assert.equal(mixed.commissionBps,725);
  assert.equal(revokes,1);
});
test("commercial-content overview and coupon endpoint do not expose any referral compensation",async()=>{
  const staff={role:"SALES",studentId:"sales-owner",roles:["SALES","CONTENT"],promoCode:"LEGACYCUPOM",commissionBps:2500,active:true};
  const result=await service.overview({$queryRaw:async()=>[{total:2}],student:{count:async()=>2},enterpriseLead:{count:async()=>3},supportTicket:{count:async()=>4},simulation:{count:async()=>5}},staff);
  assert.equal(result.code,undefined);
  assert.equal(result.commissionBps,undefined);
  assert.deepEqual(result.totals,{institutions:2,leads:3,users:2,openSupport:4,simulations:5,published:5});
  assert.throws(()=>service.sales(staff),{status:403});
  const route=require("../src/routes/StaffManagementRoute").stack.find(l=>l.route?.path==="/sales");
  let denied;
  route.route.stack[0].handle({staff,user:{id:"id"}},{status:s=>{denied=s;return {json(){}};}},()=>assert.fail("must deny"));
  assert.equal(denied,403);
});

test("institution registration records optional contracted per-student price and proposes plan atomically",async()=>{
  const input={name:"School",email:"school-new@example.invalid",institutionCode:"school-new"};
  const steps=[];
  const db=dbTx({
    student:{findFirst:async()=>null,create:async q=>{steps.push(["createStudent",q.data]);secureSelect(q);return {...q.data,id:"new-school"};}},
    institutionProfile:{create:async q=>{steps.push(["createInstitutionProfile",q.data]);return q.data;}},
    staffAudit:{create:async q=>{steps.push(["audit",q.data]);}}
  });
  for(const invalid of [-1,0.5,100000001,"1990",false,Infinity,NaN,{},[]]){
    await assert.rejects(()=>service.createInstitution(db,"admin",{...input,pricePerStudentCents:invalid}),{status:400});
  }
  assert.deepEqual(steps,[],"invalid price is rejected before any write");
  for(const valid of [0,1990,100000000]){
    steps.length=0;
    const result=await service.createInstitution(db,"admin",{...input,pricePerStudentCents:valid});
    assert.equal(result.id,"new-school");
    assert.deepEqual(steps.map(([step])=>step),["createStudent","createInstitutionProfile","audit"]);
    assert.deepEqual(steps[1][1],{institutionId:"new-school",pricePerStudentCents:valid,planStatus:"PROPOSED"});
    assert.deepEqual(steps[2][1].details,{institutionCode:"school-new",pricePerStudentCents:valid});
    assert.equal(steps[0][1].passwordHash,undefined);
  }
  for(const optional of [{}, {pricePerStudentCents:null}]){
    steps.length=0;
    await service.createInstitution(db,"commercial",{...input,...optional});
    assert.deepEqual(steps.map(([step])=>step),["createStudent","audit"]);
  }
});

test("institution registration normalizes optional CNPJ, city, contact and phone in the same profile",async()=>{
  const input={name:"School",email:"school-contact@example.invalid",institutionCode:"school-contact"};
  const steps=[];
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>{steps.push(["student",q.data]);secureSelect(q);return {...q.data,id:"new-school"};}},institutionProfile:{create:async q=>{steps.push(["profile",q.data]);}},staffAudit:{create:async q=>{steps.push(["audit",q.data]);}}});
  for(const invalid of [{cnpj:"12.345/0001-00"},{cnpj:"ABC12345678901234"},{cnpj:12345678901234},{city:"x"},{city:"<script>"},{city:"x".repeat(121)},{responsibleName:"x".repeat(181)},{phone:"123"},{phone:"(31) ABCDE-0000"},{phone:1234567890}]){
    await assert.rejects(()=>service.createInstitution(db,"admin",{...input,...invalid}),{status:400});
  }
  assert.deepEqual(steps,[]);
  const fields={cnpj:"12.345.678/0001-90",city:"  Belo   Horizonte / MG  ",responsibleName:"  Nome   Responsável  ",phone:"+55 (31) 99999-0000"};
  const expected={institutionId:"new-school",cnpj:"12345678000190",city:"Belo Horizonte / MG",responsibleName:"Nome Responsável",phone:"5531999990000"};
  await service.createInstitution(db,"commercial",{...input,...fields});
  assert.deepEqual(steps.map(([step])=>step),["student","profile","audit"]);
  assert.deepEqual(steps[1][1],{...expected,planStatus:"NOT_CONFIGURED"});
  assert.deepEqual(steps[2][1].details,{institutionCode:"school-contact",contactFields:["cnpj","city","responsibleName","phone"]});
  steps.length=0;
  await service.createInstitution(db,"admin",{...input,...fields,pricePerStudentCents:1234});
  assert.deepEqual(steps[1][1],{...expected,planStatus:"PROPOSED",pricePerStudentCents:1234});
  assert.equal(steps[2][1].details.pricePerStudentCents,1234);
  steps.length=0;
  await service.createInstitution(db,"commercial",{...input,cnpj:"",city:"   ",responsibleName:null,phone:"",pricePerStudentCents:null});
  assert.deepEqual(steps.map(([step])=>step),["student","audit"]);
});

test("manual institutional contract stores the monthly negotiated price, cycle and seat count together",async()=>{
  const input={name:"School",email:"school-contract@example.invalid",institutionCode:"school-contract",pricePerStudentCents:1700};
  const steps=[];
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>({...q.data,id:"new-school"})},institutionProfile:{create:async q=>{steps.push(q.data);return q.data;}},staffAudit:{create:async()=>{}}});
  for(const bad of [{billingCycle:"weekly"},{seatLimit:0},{seatLimit:100001},{seatLimit:2.5},{seatLimit:"50"}]){
    await assert.rejects(service.createInstitution(db,"admin",{...input,...bad}),{status:400});
  }
  assert.deepEqual(steps,[]);
  for(const billingCycle of ["monthly","annual"]){
    await service.createInstitution(db,"admin",{...input,billingCycle,seatLimit:50});
    assert.deepEqual(steps.at(-1),{institutionId:"new-school",pricePerStudentCents:1700,billingCycle,seatLimit:50,planStatus:"PROPOSED"});
  }
});

test("contacted commercial proposals convert exactly once and archive without deleting history",async()=>{
  const lead={id:"lead-1",institutionName:"School Lead",status:"CONTACTED",email:"lead@example.invalid",institutionEmail:"escola@example.invalid",city:"Montes Claros / MG",cnpj:null,representativeName:"Consultor",whatsapp:"+5538999990000",studentCount:50,moduleIds:["simulados","redacao"],billingCycle:"annual",pricePerStudentCents:1000,totalCents:540000,archivedAt:null,convertedInstitutionId:null};
  const steps=[];
  const db=dbTx({enterpriseLead:{findUnique:async()=>({...lead}),updateMany:async q=>{Object.assign(lead,q.data);return {count:1};}},student:{findFirst:async()=>null,create:async q=>({...q.data,id:"inst-1"})},institutionProfile:{create:async q=>{steps.push(q.data);return q.data;}},staffAudit:{create:async()=>{}}});
  const item=await service.convertLead(db,"admin",lead.id,{name:"School Negotiated",seatLimit:75,moduleIds:["simulados"]});
  assert.equal(item.name,"School Negotiated");
  assert.deepEqual({...item.institutionTeam.create,passwordHash:undefined,temporaryPasswordExpiresAt:undefined},{name:"Conta master",email:lead.institutionEmail,role:"ADMIN",isMaster:true,active:true,mustChangePassword:true,passwordHash:undefined,temporaryPasswordExpiresAt:undefined});assert.ok(item.temporaryPassword);
  assert.equal(lead.status,"CLOSED");assert.equal(lead.convertedInstitutionId,"inst-1");
  assert.equal(steps[0].seatLimit,75);assert.equal(steps[0].pricePerStudentCents,900);assert.equal(steps[0].billingCycle,"annual");assert.deepEqual(steps[0].moduleIds,["simulados"]);
  await assert.rejects(service.convertLead(db,"admin",lead.id,{}),{status:409});
  await assert.rejects(service.archiveLead(db,"admin",lead.id),{status:409});
  lead.status="PENDING_CONTACT";lead.convertedInstitutionId=null;
  await assert.rejects(service.archiveLead(db,"admin",lead.id),{status:409});
  lead.status="CONTACTED";
  const archived=await service.archiveLead(db,"admin",lead.id);
  assert.ok(archived.archivedAt);assert.equal(archived.status,"CLOSED");
  await assert.rejects(service.convertLead(db,"admin",lead.id,{}),{status:409});
});


test("overview matches visible support queue and separates platform and institutional simulations",async()=>{
  const supportQueries=[], simulationQueries=[];
  const db={
    $queryRaw:async()=>[{total:0}],student:{count:async()=>0}, enterpriseLead:{count:async()=>0}, attempt:{count:async()=>0},
    staffAccess:{count:async()=>0},
    affiliateApplication:{count:async q=>{assert.deepEqual(q.where,{status:"PENDING"});return 2;}},
    advertiserCampaign:{count:async q=>{assert.deepEqual(q.where,{status:"PENDING"});return 3;}},
    simulation:{count:async query=>{simulationQueries.push(query.where);return query.where.ownerInstitutionId===null?(query.where.published?2:3):7;}},
    supportTicket:{count:async query=>{supportQueries.push(query.where);return 5;}}
  };
  const admin=await service.overview(db,{role:"ADMIN",active:true,studentId:"admin"});
  assert.equal(admin.totals.simulations,3);
  assert.equal(admin.totals.published,2);
  assert.equal(admin.totals.institutionSimulations,7);
  assert.equal(admin.totals.affiliateApplications,2);
  assert.equal(admin.totals.advertiserApplications,3);
  assert.deepEqual(simulationQueries[0],{ownerInstitutionId:null,deletedAt:null});
  assert.deepEqual(simulationQueries[1],{ownerInstitutionId:null,deletedAt:null,published:true,reviewStatus:"APPROVED"});
  assert.equal(simulationQueries[2].ownerInstitution.is.deletedAt,null);
  assert.deepEqual(supportQueries[0].subject.is.OR,[service.actualStudentWhere,{role:"INSTITUTION"}]);
  assert.deepEqual(supportQueries[0].status,{in:["OPEN","IN_PROGRESS"]});
  const sales=await service.overview(db,{role:"SALES",studentId:"sales-owner",active:true});
  assert.equal(sales.totals.openSupport,5);
  assert.equal(sales.totals.institutionSimulations,undefined);
  assert.equal(sales.totals.affiliateApplications,undefined);
  assert.equal(sales.totals.advertiserApplications,undefined);
  assert.deepEqual(supportQueries[1].subject,supportQueries[0].subject);
  assert.deepEqual(supportQueries[1].OR,[
    {status:"OPEN",assigneeId:null,OR:[{refundRequest:{is:null}},{refundRequest:{is:{status:"REQUESTED"}}}]},
    {status:"IN_PROGRESS",assigneeId:"sales-owner"}
  ]);
  await assert.rejects(()=>service.overview(db,{role:"SALES",active:true}),{status:403});
  const content=await service.overview(db,{role:"CONTENT",active:true,studentId:"content-owner"});
  assert.deepEqual(content.totals,{simulations:3,published:2});
});

test("contacted supervisor proposal requires verified distinct master and creates separate inactive member",async()=>{
 const lead={id:"lead-supervisor",institutionName:"School Lead",status:"CONTACTED",email:"supervisor@example.invalid",institutionEmail:"master@example.invalid",role:"Supervisor(a)",city:"Montes Claros / MG",address:{zipCode:"39400001",city:"Montes Claros",state:"MG"},representativeName:"Supervisor Teste",whatsapp:"+5538999990000",studentCount:50,moduleIds:["simulados"],billingCycle:"monthly",pricePerStudentCents:700,totalCents:35000,archivedAt:null,convertedInstitutionId:null};
 const members=[],updates=[];
 const db=dbTx({enterpriseLead:{findUnique:async()=>({...lead}),updateMany:async q=>{Object.assign(lead,q.data);return {count:1};}},student:{findFirst:async()=>null,create:async q=>({...q.data,id:"inst-supervisor"})},institutionProfile:{create:async q=>q.data,update:async q=>updates.push(q.data)},institutionTeamMember:{create:async q=>members.push(q.data)},staffAudit:{create:async()=>{}}});
 await assert.rejects(service.convertLead(db,"admin",lead.id,{email:lead.email}),{status:400});
 const item=await service.convertLead(db,"admin",lead.id,{});
 assert.equal(item.institutionTeam.create.email,"master@example.invalid");
 assert.deepEqual(members,[{institutionId:"inst-supervisor",name:lead.representativeName,email:lead.email,phone:lead.whatsapp,role:"MANAGER",jobTitle:"SUPERVISOR",isMaster:false,active:false}]);
 assert.deepEqual(updates,[{address:lead.address}]);
});

test("users list contains only personal profiles; explicit support lookup includes school profiles",async()=>{
 const seen=[];const db={student:{findMany:async q=>{assert.equal(q.select.passwordHash,undefined);assert.equal(q.select.googleId,undefined);seen.push(q.where);return [];},count:async()=>0}};
 await service.users(db,{grouped:1,search:"shared",page:1,pageSize:30});
 assert.equal(seen[0].accountScope,"PERSONAL");
 await service.users(db,{purpose:"support",search:"shared",page:1,pageSize:30});
 assert.equal(seen[1].accountScope,undefined);assert.equal(seen[1].role,"STUDENT");
});

test("direct institution registration persists final annual total, rejects conflicting stale rate or discount",async()=>{
 const input={name:"School",email:"school-fixed@example.invalid",institutionCode:"school-fixed",pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200001,discountCents:null,billingCycle:"annual",seatLimit:100,pricePerStudentCents:null};
 const steps=[];const db=dbTx({student:{findFirst:async()=>null,create:async q=>({id:"fixed-school",role:"INSTITUTION",institutionCode:q.data.institutionCode})},institutionProfile:{create:async q=>{steps.push(q.data);return q.data;}},staffAudit:{create:async q=>{steps.push(q.data.details);}}});
 await service.createInstitution(db,"admin",input);
 assert.deepEqual(steps[0],{institutionId:"fixed-school",pricingMode:"FIXED_ANNUAL",fixedAnnualCents:1200001,billingCycle:"annual",seatLimit:100,planStatus:"PROPOSED"});
 assert.equal(steps[1].discountCents,undefined); await assert.rejects(()=>service.createInstitution(db,"admin",{...input,discountCents:0}),{status:400});
 await assert.rejects(()=>service.createInstitution(db,"admin",{...input,pricePerStudentCents:1700}),{status:400});
 await assert.rejects(()=>service.createInstitution(db,"admin",{...input,billingCycle:"monthly"}),{status:400});
});