const test=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/StaffManagementService");
const dbTx=tx=>({$transaction:async (fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(tx);}});
const student={id:"target",name:"Test",email:"test@example.invalid",role:"STUDENT",planActive:"FREE",planExpiresAt:null,status:"ACTIVE"};
test("role guards forbid inactive users, sales and content from admin routes",async()=>{
  const router=require("../src/routes/StaffManagementRoute");
  for(const layer of router.stack.filter(l=>l.route)){
    const path=layer.route.path;
    const gate=layer.route.stack[0].handle;
    const allowed=path==="/overview"?["ADMIN","SALES","CONTENT"]:path==="/sales"?["SALES"]:["ADMIN"];
    for(const role of [null,"ADMIN","SALES","CONTENT"]){
      for(const active of [true,false]){
        let status,nextCalled=false;
        await gate({staff:role?{role,active}:null,user:{id:"actor"}},{status:s=>{status=s;return {json(){}};}},()=>{nextCalled=true;});
        assert.equal(nextCalled,Boolean(active&&allowed.includes(role)),path);
        if(!nextCalled)assert.equal(status,403);
      }
    }
  }
});
test("bound pagination and forbid permanent deletion and sensitive changes",async()=>{
  assert.throws(()=>service.pagination({pageSize:"101"}),{status:400});
  assert.equal(service.pagination({page:3,pageSize:10}).skip,20);
  await assert.rejects(()=>service.updateUser({},"actor","actor",{status:"SUSPENDED"}),{status:403});
  await assert.rejects(()=>service.updateUser({},"actor","target",{role:"ADMIN"}),{status:400});
  const db=dbTx({student:{findUnique:async()=>student},staffAccess:{findUnique:async()=>({studentId:"target"})}});
  await assert.rejects(()=>service.updateUser(db,"actor","target",{status:"SUSPENDED"}),{status:403});
  await assert.rejects(()=>service.updateUser(db,"actor","target",{status:"DELETED"}),{status:400});
});
test("manual subscription changes are audited and never manufacture paid credit",async()=>{
  let saved,audit;
  const db=dbTx({
    student:{findUnique:async q=>{assert.equal(q.select.passwordHash,undefined);return student;},update:async q=>{saved=q.data;assert.equal(q.select.passwordHash,undefined);return {...student,...q.data};}},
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
test("staff collaborators cannot promote or revoke admin; sales codes normalized",async()=>{
  await assert.rejects(()=>service.grantCollaborator({},"actor",{email:"test@example.invalid",role:"ADMIN"}),{status:400});
  await assert.rejects(()=>service.updateCollaborator(dbTx({staffAccess:{findUnique:async()=>({role:"ADMIN"})}}),"actor","admin",{active:false}),{status:403});
  let created,audit;
  const db=dbTx({student:{findUnique:async()=>student},staffAccess:{findUnique:async()=>null,create:async q=>{created=q.data;return q.data;}},staffAudit:{create:async q=>{audit=q.data;}}});
  await service.grantCollaborator(db,"actor",{email:"test@example.invalid",role:"SALES",promoCode:" x "});
  assert.equal(created.promoCode,"X");
  assert.equal(created.role,"SALES");
  assert.equal(audit.action,"GRANT_STAFF");
});
test("institution creation checks duplicate codes and does not issue credentials",async()=>{
  let created;
  const db=dbTx({student:{findFirst:async()=>null,create:async q=>{created=q.data;return {...q.data,id:"new"};}},staffAudit:{create:async()=>{}}});
  const result=await service.createInstitution(db,"actor",{name:"School",email:"school@example.invalid",institutionCode:"school-1"});
  assert.equal(result.institutionCode,"SCHOOL-1");
  assert.equal(result.role,"INSTITUTION");
  assert.equal(created.passwordHash,undefined);
});
test("role overview exposes only its scoped figures; sales stores only actual code",async()=>{
  assert.deepEqual(await service.overview({}, {role:"SALES",promoCode:"TEST"}),{role:"SALES",code:"TEST"});
  assert.deepEqual(service.sales({role:"SALES",promoCode:"TEST",active:true}),{code:"TEST",active:true});
  assert.deepEqual(await service.overview({simulation:{count:async q=>q?2:5}},{role:"CONTENT"}),{role:"CONTENT",totals:{simulations:5,published:2}});
});
test("attempt list calculates genuine scores without exposing raw answers",async()=>{
  const db={attempt:{findMany:async()=>[{id:"a",studentId:"target",answers:[{alternative:{isCorrect:true}},{alternative:null}]}],count:async()=>1},student:{findMany:async q=>{assert.deepEqual(q.select,{id:true,name:true,email:true});return [{id:"target",name:"Test",email:"test@example.invalid"}];}}};
  const r=await service.attempts(db,{});
  assert.equal(r.items[0].totalCorrect,1);assert.equal(r.items[0].accuracy,50);assert.equal(r.items[0].answers,undefined);
});