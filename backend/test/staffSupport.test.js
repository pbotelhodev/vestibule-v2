const test=require("node:test");
const assert=require("node:assert/strict");
const service=require("../src/services/StaffSupportService");
const dbTx=tx=>({$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,"Serializable");return fn(tx);}});
const activeStaff={active:true,removedAt:null,roles:["SALES"],student:{status:"ACTIVE"}};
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
  const r=await service.listSupport(db,{status:"IN_PROGRESS",subjectId:"student-1",search:"matricula",page:"2",pageSize:"5"},"SALES","sales");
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
  const db=dbTx({staffAccess:{findUnique:async()=>activeStaff},supportTicket:{findFirst:async()=>({id:"t-1",subjectId:"student-1",status:"IN_PROGRESS",priority:"NORMAL",assigneeId:"admin"}),update:async q=>{saved=q.data;return {id:"t-1",subjectId:"student-1",status:"OPEN",priority:"NORMAL",...saved};}},staffAudit:{create:async q=>{audit=q.data;}}});
  const item=await service.updateSupport(db,"admin","t-1",{status:"RESOLVED",priority:"HIGH",description:"Internal resolution note"},"ADMIN");
  assert.equal(item.status,"RESOLVED");
  assert.equal(saved.updatedBy,"admin");
  assert.equal(audit.action,"UPDATE_SUPPORT_TICKET");
  assert.deepEqual(audit.details.fields,["status","priority","description"]);
  assert.equal(audit.details.before.status,"IN_PROGRESS");
  assert.equal(audit.details.after.status,"RESOLVED");
  assert.equal(audit.details.description,undefined);
  await assert.rejects(()=>service.updateSupport(db,"sales","t-1",{subjectId:"student-2"},"SALES"),{status:400});
  await assert.rejects(()=>service.updateSupport(db,"sales","t-1",{},"SALES"),{status:400});
  await assert.rejects(()=>service.updateSupport(db,"content","t-1",{status:"RESOLVED"},"CONTENT"),{status:403});
  await assert.rejects(()=>service.updateSupport(dbTx({supportTicket:{findFirst:async()=>null}}),"admin","not-found",{status:"RESOLVED"}),{status:404});
});

test("only one active agent claims an open ticket; others cannot claim or edit it",async()=>{
  let row={id:"ticket",subjectId:"student-1",status:"OPEN",assigneeId:null,assignedAt:null,priority:"NORMAL"},audit=[];
  const db=dbTx({staffAccess:{findUnique:async()=>activeStaff},supportTicket:{
    findFirst:async()=>({...row}),findUnique:async()=>({...row}),updateMany:async({where,data})=>{
      assert.equal(where.assigneeId,null);assert.equal(where.status,"OPEN");
      if(row.status!=="OPEN"||row.assigneeId)return {count:0};
      Object.assign(row,data);return {count:1};
    },
    update:async({data})=>{Object.assign(row,data);return {...row};}
  },staffAudit:{create:async({data})=>audit.push(data)}});
  await assert.rejects(()=>service.updateSupport(db,"a","ticket",{description:"Unclaimed modification"},"SALES"),{status:403});
  const first=await service.claimSupport(db,"a","ticket","SALES");assert.equal(first.assigneeId,"a");assert.equal(first.status,"IN_PROGRESS");assert.equal(first.canEdit,true);assert.ok(first.assignedAt instanceof Date);
  await assert.rejects(()=>service.claimSupport(db,"b","ticket","SALES"),{status:409});
  await assert.rejects(()=>service.updateSupport(db,"b","ticket",{status:"RESOLVED"},"SALES"),{status:403});
  await assert.rejects(()=>service.updateSupport(db,"admin","ticket",{status:"RESOLVED"},"ADMIN"),{status:403});
  const released=await service.updateSupport(db,"a","ticket",{status:"OPEN"},"SALES");assert.equal(released.assigneeId,null);assert.equal(released.assignedAt,null);
  const second=await service.claimSupport(db,"b","ticket","SALES");assert.equal(second.assigneeId,"b");
  const resolved=await service.updateSupport(db,"b","ticket",{status:"RESOLVED"},"SALES");assert.equal(resolved.status,"RESOLVED");assert.equal(resolved.assigneeId,"b");assert.equal(resolved.canEdit,false);
  await assert.rejects(()=>service.claimSupport(db,"a","ticket","SALES"),{status:409});
  await assert.rejects(()=>service.updateSupport(db,"b","ticket",{status:"OPEN"},"SALES"),{status:403});
  assert.ok(audit.some(a=>a.action==="CLAIM_SUPPORT_TICKET"));
});
test("claim checks current permission and the conditional reservation result",async()=>{
  const db=dbTx({staffAccess:{findUnique:async()=>({...activeStaff,active:false})}});
  await assert.rejects(()=>service.claimSupport(db,"former","ticket","SALES"),{status:403});
  const race=dbTx({staffAccess:{findUnique:async()=>activeStaff},supportTicket:{findFirst:async()=>({id:"ticket",status:"OPEN",assigneeId:null}),updateMany:async()=>({count:0})}});
  await assert.rejects(()=>service.claimSupport(race,"a","ticket","SALES"),{status:409});
});
test("staff removal releases only pending tickets and adds a marked history entry",async()=>{
 const {reopenAssignedTickets}=require("../src/services/supportAssignment");
 let params,changes,audit=[];
 const tx={supportTicket:{findMany:async({where})=>{params=where;return [{id:"t",subjectId:"student"}]},updateMany:async q=>{assert.deepEqual(q.where,params);changes=q.data;return {count:1};}},staffAudit:{create:async({data})=>audit.push(data)}};
 assert.equal(await reopenAssignedTickets(tx,"admin","sales","STAFF_REMOVED"),1);
 assert.deepEqual(params,{assigneeId:"sales",status:"IN_PROGRESS"});
 assert.equal(changes.status,"OPEN");assert.equal(changes.assigneeId,null);assert.equal(changes.assignedAt,null);assert.ok(changes.reopenedAt instanceof Date);assert.equal(changes.reopenedReason,"STAFF_REMOVED");
 assert.equal(audit[0].action,"REOPEN_SUPPORT_TICKET");assert.equal(audit[0].details.previousAssigneeId,"sales");
});
test("list identifies ownership for the authenticated staff member",async()=>{
 const db={supportTicket:{findMany:async()=>[{id:"t1",assigneeId:"a",status:"IN_PROGRESS"},{id:"t2",assigneeId:"b",status:"IN_PROGRESS"},{id:"t3",assigneeId:"a",status:"RESOLVED"}],count:async()=>3}};
 const result=await service.listSupport(db,{},"SALES","a");
 assert.deepEqual(result.items.map(row=>row.canEdit),[true,false,false]);
});

test("ticket protocol can be found with hash prefix or complete UUID without changing role scope",async()=>{
 let where;
 const db={supportTicket:{findMany:async q=>{where=q.where;return [];},count:async()=>0}};
 for(const input of ["#BEAAE566","beaae566-867d-4d55-9553-634d605d9fce"]){
   await service.listSupport(db,{search:input},"SALES","actor");
   assert.ok(where.OR.some(x=>x.id?.startsWith===input.replace(/^#/,"")));
   assert.ok(where.subject.is.OR.length>0);
 }
 await service.listSupport(db,{search:"nome do aluno"},"ADMIN","actor");
 assert.equal(where.OR.some(x=>x.id),false);
});


test("essay support category filters legacy aliases without widening commercial scope",async()=>{
 const {canonicalSupportTitle}=require("../src/services/supportCategories");
 assert.equal(canonicalSupportTitle(" REDACAO  E  REVISAO "),"Redação e revisão");
 assert.equal(canonicalSupportTitle("Redação"),"Redação e revisão");
 assert.equal(canonicalSupportTitle("Outros"),"Outros");
 let lookup;
 const db={supportTicket:{findMany:async q=>{lookup=q;return [];},count:async()=>0}};
 await service.listSupport(db,{category:"REDACAO",status:"OPEN",search:"assunto",page:2,pageSize:30},"SALES","agent");
 assert.equal(lookup.where.status,"OPEN");
 assert.ok(lookup.where.title.in.includes("Redação e revisão"));
 assert.ok(lookup.where.title.in.includes("Redacao"));
 assert.equal(lookup.where.title.mode,"insensitive");
 assert.equal(lookup.skip,30);
 assert.ok(lookup.where.AND[0].OR.some(q=>q.assigneeId==="agent"));
 assert.ok(lookup.where.OR.some(q=>q.description?.contains==="assunto"));
 await assert.rejects(service.listSupport(db,{category:"ANY"},"SALES","agent"),{status:400});
 await assert.rejects(service.listSupport(db,{category:"REDACAO"},"CONTENT","agent"),{status:403});
 let saved;
 const create=dbTx({student:{findFirst:async()=>subject},supportTicket:{create:async q=>{saved=q.data;return {...saved,id:"t-essay"};}},staffAudit:{create:async()=>{}}});
 await service.createSupport(create,"agent",{subjectId:"student-1",title:"REDACAO",description:"Dúvida sobre a correção"},"SALES");
 assert.equal(saved.title,"Redação e revisão");
});
