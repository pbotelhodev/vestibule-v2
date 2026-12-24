const test=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/StaffSupportService");
const dbTx=tx=>({$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(tx);}});
const subject={id:"student-1",role:"STUDENT",name:"Student",email:"student@example.invalid"};
test("support routes are accessible only with active administrator or commercial identity",async()=>{
  const router=require("../src/routes/StaffSupportRoute");
  for(const layer of router.stack.filter(l=>l.route)){
    const gate=layer.route.stack[0].handle;
    for(const role of [null,"ADMIN","SALES","AFFILIATE","CONTENT"]){
      for(const active of [true,false]){
        let accepted=false,responseStatus;
        await gate({staff:role?{role,active}:null,user:{id:"actor"}},{status:s=>{responseStatus=s;return {json(){}};}},()=>{accepted=true;});
        assert.equal(accepted,Boolean(active&&["ADMIN","SALES"].includes(role)));
        if(!accepted)assert.equal(responseStatus,403);
      }
    }
  }
});
test("support list filters by status, subject, search and pagination, exposing only selected subject fields",async()=>{
  let lookup;
  const db={supportTicket:{findMany:async q=>{lookup=q;return [];},count:async()=>0}};
  const r=await service.listSupport(db,{status:"IN_PROGRESS",subjectId:"student-1",search:"matricula",page:"2",pageSize:"5"},"SALES");
  assert.equal(r.page,2);
  assert.equal(r.pageSize,5);
  assert.equal(lookup.skip,5);
  assert.equal(lookup.where.status,"IN_PROGRESS");
  assert.equal(lookup.where.subjectId,"student-1");
  assert.ok(lookup.where.OR.some(c=>c.description?.contains==="matricula"));
  assert.ok(lookup.where.subject.is.OR.some(c=>c.role==="INSTITUTION"));
  const studentWhere=lookup.where.subject.is.OR.find(c=>c.role==="STUDENT");
  assert.ok(studentWhere.AND.some(c=>c.NOT?.email?.endsWith==="@staff.vestibule.invalid"));
  assert.deepEqual(lookup.select.subject.select,{id:true,name:true,email:true,role:true});
  await assert.rejects(()=>service.listSupport(db,{status:"DELETED"}),{status:400});
  await assert.rejects(()=>service.listSupport(db,{},"AFFILIATE"),{status:403});
});
test("create ticket verifies ordinary student or institution; status and creator cannot be overridden",async()=>{
  let created,where,audit;
  const db=dbTx({student:{findFirst:async q=>{where=q.where;return subject;}},supportTicket:{create:async q=>{created=q.data;return {...created,id:"ticket-1"};}},staffAudit:{create:async q=>{audit=q.data;}}});
  const item=await service.createSupport(db,"sales",{subjectId:"student-1",title:"Help with account",description:"Student reported login issue",priority:"HIGH"},"SALES");
  assert.equal(item.status,"OPEN");
  assert.equal(item.priority,"HIGH");
  assert.equal(created.createdBy,"sales");
  assert.equal(created.updatedBy,"sales");
  assert.equal(audit.action,"CREATE_SUPPORT_TICKET");
  assert.equal(audit.targetId,"ticket-1");
  assert.equal(audit.details.subjectId,"student-1");
  assert.equal(audit.details.description,undefined);
  assert.equal(where.id,"student-1");
  assert.ok(where.OR.some(c=>c.role==="INSTITUTION"));
  for(const invalid of [{status:"RESOLVED"},{createdBy:"admin"},{title:"ab"},{description:"a".repeat(5001)},{priority:"URGENT"}]){
    await assert.rejects(()=>service.createSupport(db,"sales",{subjectId:"student-1",title:"Valid title",description:"Valid description",...invalid},"SALES"),{status:400});
  }
  await assert.rejects(()=>service.createSupport(dbTx({student:{findFirst:async()=>null}}),"sales",{subjectId:"staff-1",title:"Valid title",description:"Valid description"},"SALES"),{status:404});
});
test("ticket update permits status, priority and internal details; prevents target reassignment",async()=>{
  let saved,audit;
  const db=dbTx({supportTicket:{findFirst:async()=>({id:"t-1",subjectId:"student-1",status:"OPEN",priority:"NORMAL"}),update:async q=>{saved=q.data;return {id:"t-1",subjectId:"student-1",status:"OPEN",priority:"NORMAL",...saved};}},staffAudit:{create:async q=>{audit=q.data;}}});
  const item=await service.updateSupport(db,"admin","t-1",{status:"RESOLVED",priority:"HIGH",description:"Internal resolution note"},"ADMIN");
  assert.equal(item.status,"RESOLVED");
  assert.equal(saved.updatedBy,"admin");
  assert.equal(audit.action,"UPDATE_SUPPORT_TICKET");
  assert.deepEqual(audit.details.fields,["status","priority","description"]);
  assert.equal(audit.details.before.status,"OPEN");
  assert.equal(audit.details.after.status,"RESOLVED");
  assert.equal(audit.details.description,undefined);
  await assert.rejects(()=>service.updateSupport(db,"sales","t-1",{subjectId:"student-2"},"SALES"),{status:400});
  await assert.rejects(()=>service.updateSupport(db,"sales","t-1",{},"SALES"),{status:400});
  await assert.rejects(()=>service.updateSupport(db,"content","t-1",{status:"RESOLVED"},"CONTENT"),{status:403});
  await assert.rejects(()=>service.updateSupport(dbTx({supportTicket:{findFirst:async()=>null}}),"admin","not-found",{status:"RESOLVED"}),{status:404});
});
