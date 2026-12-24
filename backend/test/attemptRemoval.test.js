const test=require("node:test");
const assert=require("node:assert/strict");
const s=require("../src/services/AttemptRemovalService");
const admin={active:true,studentId:"admin",roles:["ADMIN"]},sales={active:true,studentId:"sales",roles:["SALES"]},student={id:"student",status:"ACTIVE",role:"STUDENT"};
function dbMock(){
 let a={id:"a",studentId:"student",deletedAt:null,finishedAt:new Date(),simulation:{title:"Matemática"}},req=null,answersDeleted=false;
 const audit=[];
 const tx={
  $queryRawUnsafe:async()=>[],
  attempt:{findMany:async q=>{assert.equal(q.where.id.startsWith,"12345678-abcd");return [{id:"a"}]},findUnique:async()=>a,update:async({data})=>{a={...a,...data};return a},delete:async()=>{a=null;}},
  attemptAnswer:{deleteMany:async()=>{answersDeleted=true}},
  attemptRemovalRequest:{
   findFirst:async()=>req&&["REQUESTED","PENDING_APPROVAL"].includes(req.status)?req:null,
   findUnique:async()=>req,
   create:async({data})=>{req={id:"r",status:"REQUESTED",...data};return req;},
   updateMany:async({where,data})=>{if(!req||where.status!==req.status)return {count:0};req={...req,...data};return {count:1}},
   update:async({data})=>{req={...req,...data};return req},
  },staffAudit:{create:async({data})=>audit.push(data)},
 };
 return {get a(){return a},get req(){return req},get answersDeleted(){return answersDeleted},audit,$transaction:async fn=>fn(tx)};
}
test("student can only request own attempt; duplicate, malformed reasons and non-admin edits rejected",async()=>{
 const db=dbMock();
 await assert.rejects(()=>s.studentRequest(db,{...student,id:"other"},"a",{reason:"Erro na conexão"}),{status:404});
 await assert.rejects(()=>s.studentRequest(db,student,"a",{reason:"x"}),{status:400});
 await s.studentRequest(db,student,"a",{reason:"Finalizei sem querer"});
 await assert.rejects(()=>s.studentRequest(db,student,"a",{reason:"Outro motivo"}),{status:409});
 await assert.rejects(()=>s.directArchive(db,sales,"a",{reason:"Tentativa equivocada"}),{status:403});
 assert.equal(db.a.deletedAt,null);
});
test("commercial forwarding changes no attempt; only admin approval archives and allows restoration and permanent removal",async()=>{
 const db=dbMock();await s.studentRequest(db,student,"a",{reason:"Finalizei sem querer"});
 await assert.rejects(()=>s.decide(db,admin,"r",{decision:"APPROVED",reason:"Confirmado"}),{status:409});
 await s.forwardRequest(db,sales,"r",{reason:"Pedido verificado"});
 assert.equal(db.req.status,"PENDING_APPROVAL");assert.equal(db.a.deletedAt,null);
 await assert.rejects(()=>s.decide(db,sales,"r",{decision:"APPROVED",reason:"Confirmado"}),{status:403});
 await s.decide(db,admin,"r",{decision:"APPROVED",reason:"Confirmado"});
 assert.ok(db.a.deletedAt);assert.equal(db.req.status,"APPROVED");assert.equal(db.answersDeleted,false);
 await s.restore(db,admin,"a");assert.equal(db.a.deletedAt,null);assert.equal(db.req.status,"RESTORED");
 await assert.rejects(()=>s.purge(db,admin,"a",{reason:"Exclusão permanente"}),{status:409});
 await s.directArchive(db,admin,"a",{reason:"Foi entregue sem querer"});
 await s.purge(db,admin,"a",{reason:"Exclusão permanente"});
 assert.equal(db.a,null);assert.equal(db.answersDeleted,true);assert.equal(db.req.status,"PURGED");
});
test("rejection preserves the record and allows new justified request",async()=>{
 const db=dbMock();await s.staffRequest(db,sales,"a",{reason:"Erro reportado pelo aluno"});await s.decide(db,admin,"r",{decision:"REJECTED",reason:"Não confirmado"});assert.equal(db.a.deletedAt,null);assert.equal(db.req.status,"REJECTED");await s.studentRequest(db,student,"a",{reason:"Novas evidências"});assert.equal(db.req.status,"REQUESTED");
});
test("student list is own and does not select internal forwarding metadata; commercial list is scoped",async()=>{
 let studentQuery,staffQuery;
 const db={attemptRemovalRequest:{findMany:async q=>{if(q.select)studentQuery=q;else staffQuery=q;return []},count:async()=>0},student:{findMany:async()=>[]}};
 await s.studentRequests(db,student,{attemptId:"a"});assert.deepEqual(studentQuery.where,{studentId:"student",attemptId:"a"});assert.equal(studentQuery.select.forwardedBy,undefined);
 await s.staffRequests(db,sales,{});assert.deepEqual(staffQuery.where.OR,[{status:"REQUESTED"},{forwardedBy:"sales"}]);
 await s.staffRequests(db,admin,{});assert.deepEqual(staffQuery.where,{});
});
test("commercial can locate the same short ID displayed to students",async()=>{const db=dbMock();await s.staffRequest(db,sales,"#12345678-ABCD",{reason:"Pedido confirmado"});assert.equal(db.req.attemptId,"a");});
