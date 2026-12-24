const {test}=require("node:test"),assert=require("node:assert/strict");
const {monthBoundaries,supportDashboard}=require("../src/services/SupportDashboardService");
test("monthly periods follow Brasília rather than UTC and cross years",()=>{
 const months=monthBoundaries(new Date("2027-01-01T02:59:59Z"));
 assert.equal(months.at(-1).key,"2026-12");
 assert.equal(months.at(-1).end.toISOString(),"2027-01-01T03:00:00.000Z");
 assert.equal(monthBoundaries(new Date("2027-01-01T03:00:00Z")).at(-1).key,"2027-01");
});
test("real monthly and per-agent counts preserve zero-active rows and historical assignments",async()=>{
 const calls=[];
 const db={supportTicket:{count:async({where})=>{calls.push(where);return where.status==="RESOLVED"?2:3},groupBy:async({where})=>where.status==="IN_PROGRESS"?[{assigneeId:"a",assigneeNameSnapshot:"A",_count:{_all:4}}]:where.updatedAt.gte.toISOString().startsWith("2026-12")?[{assigneeId:"a",assigneeNameSnapshot:"A",_count:{_all:2}}]:[{assigneeId:"old",assigneeNameSnapshot:"Old",_count:{_all:1}}]},staffAccess:{findMany:async()=>[{studentId:"a",displayName:"Current A",student:{name:"A"}},{studentId:"b",student:{name:"B"}}]}};
 const r=await supportDashboard(db,"ADMIN","a",new Date("2026-12-24T20:00:00Z"));
 assert.equal(r.months.length,6);assert.equal(r.months.at(-1).received,3);assert.equal(r.months.at(-1).closed,2);
 assert.ok(calls.every(w=>w.subject.is.OR.length>0));
 assert.equal(r.collaborators.find(x=>x.id==="a").pending,4);
 assert.equal(r.collaborators.find(x=>x.id==="a").closed,2);
 assert.equal(r.collaborators.find(x=>x.id==="a").isMine,true);
 assert.equal(r.collaborators.find(x=>x.id==="b").closed,0);
 assert.equal(r.collaborators.find(x=>x.id==="old").previousClosed,1);
 await assert.rejects(supportDashboard(db,"CONTENT","a"),{status:403});
});

test("commercial receives only their own analytics, never team metrics",async()=>{
 const calls=[];
 const db={supportTicket:{count:async({where})=>{calls.push(where);return 1},groupBy:async({where})=>{calls.push(where);return [{assigneeId:"a",assigneeNameSnapshot:"A",_count:{_all:1}}]}},staffAccess:{findMany:async({where})=>{assert.equal(where.studentId,"a");return [{studentId:"a",displayName:"A"}]}}};
 const r=await supportDashboard(db,"SALES","a",new Date("2026-12-24T20:00:00Z"));
 assert.equal(r.isAdmin,false);assert.equal(r.months.length,2);assert.equal(r.collaborators.length,1);assert.ok(calls.every(w=>w.assigneeId==="a"));
});
