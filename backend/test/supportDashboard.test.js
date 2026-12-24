const {test}=require("node:test"),assert=require("node:assert/strict");
const {listSupport}=require("../src/services/StaffSupportService");
test("support dashboard keeps own and other pending queues separate and counts scoped metrics",async()=>{
 let listing,calls=[];
 const db={supportTicket:{findMany:async q=>{listing=q.where;return []},count:async q=>{calls.push(q.where);return q.where.status==="OPEN"?4:q.where.assigneeId==="me"?2:q.where.assigneeId?.not==="me"?3:q.where.status==="RESOLVED"?8:q.where.refundRequest?1:0}}};
 const result=await listSupport(db,{status:"IN_PROGRESS",assignment:"mine",search:"consulta"},"ADMIN","me");
 assert.equal(listing.assigneeId,"me");assert.equal(listing.status,"IN_PROGRESS");
 assert.deepEqual(result.summary,{open:4,mine:2,others:3,resolved:8,approvals:1,urgent:0});
 assert.ok(calls.every(e=>e.subject?.is?.OR?.length));
 await listSupport(db,{status:"IN_PROGRESS",assignment:"others"},"SALES","me");
 assert.deepEqual(listing.assigneeId,{not:"me"});assert.ok(listing.AND.some(x=>x.assigneeId?.not===null));
 assert.equal((await listSupport(db,{},"SALES","me")).summary.approvals,null);
 await assert.rejects(listSupport(db,{assignment:"mine"},"ADMIN",null),{status:403});
 await assert.rejects(listSupport(db,{assignment:"other_person"},"SALES","me"),{status:400});
});
