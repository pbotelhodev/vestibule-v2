const test=require("node:test");
const assert=require("node:assert/strict");
const {getCollaboratorMetrics}=require("../src/services/StaffCollaboratorMetricsService");
const admin={studentId:"admin",role:"ADMIN",roles:["ADMIN"],active:true};
const target={studentId:"actor",name:"ignored",role:"SALES",roles:["SALES","AFFILIATE","CONTENT"],active:true,username:"multi",promoCode:"MULTI",commissionBps:1500,student:{name:"Multi Staff",status:"ACTIVE"},passwordHash:"never expose"};
const date=new Date("2026-07-01T00:00:00Z");
function fixture(extra={},row=target){
  const tx={staffAccess:{findUnique:async q=>{assert.deepEqual(q.where,{studentId:"actor"});assert.equal(q.select.passwordHash,undefined);assert.equal(q.select.student.select.passwordHash,undefined);return row;}},...extra};
  return {$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,"RepeatableRead");return fn(tx);}};
}
const value=(result,key)=>result.metrics.find(m=>m.key===key)?.value;
test("mixed-role holder exposes only requested commercial area metrics, actor scoped",async()=>{
 const db=fixture({
  institutionChangeRequest:{groupBy:async q=>{assert.deepEqual(q.where,{requestedBy:"actor"});assert.deepEqual(q.by,["status"]);return [{status:"PENDING",_count:{_all:2}},{status:"APPROVED",_count:{_all:1}}];}},
  supportTicket:{count:async({where})=>{assert.ok(where.createdBy==="actor"||where.updatedBy==="actor");if(where.updatedBy)assert.equal(where.status,"RESOLVED");return where.createdBy?3:2;}},
  staffAudit:{groupBy:async({where,by})=>{assert.equal(where.actorStudentId,"actor");assert.deepEqual(by,["targetId"]);assert.ok(["INSTITUTION","ENTERPRISE_LEAD"].includes(where.targetType));
   if(where.details)assert.deepEqual(where.details,{path:["after"],equals:"CONTACTED"});return [{targetId:"one"}];},
   findMany:async q=>{assert.equal(q.where.actorStudentId,"actor");assert.equal(q.take,15);assert.equal(q.select.details,undefined);assert.ok(q.where.OR.every(v=>v.targetType!=="Simulation"));return [{id:"event",targetId:"school",targetType:"INSTITUTION",action:"CREATE_INSTITUTION",createdAt:date,details:{secret:"never"}}];}},
  student:{findMany:async q=>{assert.deepEqual(q.where,{id:{in:["school"]},role:"INSTITUTION"});return [{id:"school",name:"Test School"}];}}
 });
 const r=await getCollaboratorMetrics(db,admin,"actor","SALES");
 assert.deepEqual(r.collaborator,{studentId:"actor",name:"Multi Staff",username:"multi",roles:["SALES","AFFILIATE","CONTENT"],active:true});
 assert.equal(r.area,"SALES");assert.equal(r.period,"ALL_TIME");assert.equal(value(r,"ticketsCreated"),3);assert.equal(value(r,"ticketsResolved"),2);
 assert.equal(value(r,"leadsContacted"),1);assert.equal(value(r,"leadsConverted"),1);assert.equal(value(r,"institutionRequestsPENDING"),2);assert.equal(value(r,"institutionRequestsAPPROVED"),1);assert.equal(value(r,"institutionRequestsREJECTED"),0);assert.deepEqual(r.recent,[{id:"event",title:"Instituição cadastrada",description:"Test School",date}]);
 assert.equal(r.coupon,undefined);assert.equal(JSON.stringify(r).includes("never"),false);
});
test("content metrics are historical distinct-target audit records filtered to exact actor and publication fields",async()=>{
 let publicationFilter;
 const db=fixture({
  staffAudit:{groupBy:async({where,by})=>{assert.equal(where.actorStudentId,"actor");assert.equal(where.targetType,"Simulation");assert.deepEqual(by,["targetId"]);if(where.OR)publicationFilter=where.OR;return [{targetId:"one"},{targetId:"two"}];},
  count:async q=>{assert.deepEqual(q.where,{actorStudentId:"actor",targetType:"Simulation",action:{in:["SIMULATION_SUBMIT"]}});return 5;}, findMany:async q=>{assert.equal(q.where.actorStudentId,"actor");assert.equal(q.where.targetType,"Simulation");assert.ok(q.where.action.in.includes("SIMULATION_SUBMIT"));return [{id:"content",targetId:"sim",action:"SIMULATION_SUBMIT",createdAt:date}];}},
  simulation:{count:async q=>{assert.equal(q.where.submittedBy,"actor");assert.equal(q.where.deletedAt,null);assert.equal(q.where.ownerInstitutionId,null);return {PENDING:2,APPROVED:1,REJECTED:1}[q.where.reviewStatus];},findMany:async q=>{assert.deepEqual(q.where,{id:{in:["sim"]}});return [{id:"sim",title:"Test Simulado"}];}}
 });
 const r=await getCollaboratorMetrics(db,admin,"actor","CONTENT");
 assert.equal(r.metrics.length,7);assert.equal(value(r,"publications"),2);assert.equal(value(r,"submissions"),5);assert.equal(value(r,"submissionsPending"),2);assert.equal(value(r,"submissionsApproved"),1);assert.equal(value(r,"submissionsRejected"),1);assert.equal(r.recent[0].title,"Simulado enviado para aprovação");
 assert.deepEqual(publicationFilter,[{action:"SIMULATION_CREATE",details:{path:["published"],equals:true}},{action:"SIMULATION_UPDATE",AND:[{details:{path:["fields"],array_contains:["published"]}},{details:{path:["published"],equals:true}}]}]);
 assert.equal(r.recent[0].description,"Test Simulado");assert.equal(r.coupon,undefined);
});
test("affiliate sees only the same collaborator's confirmed payments and commissions",async()=>{
 const checkWhere=where=>assert.deepEqual(where,{sellerId:"actor",status:"CONFIRMED"});
 const db=fixture({couponRedemption:{
  aggregate:async q=>{checkWhere(q.where);return {_count:{_all:3},_sum:{paidCents:10000,commissionCents:1500}};},
  groupBy:async q=>{checkWhere(q.where);assert.deepEqual(q.by,["buyerId"]);return [{buyerId:"a"},{buyerId:"b"}];},
  findMany:async q=>{checkWhere(q.where);assert.equal(q.select.paymentRef,undefined);assert.equal(q.select.buyer,undefined);return [{id:"redemption",promoCode:"V1",plan:"PRO",billing:"monthly",paidCents:1000,commissionCents:150,createdAt:date,paymentRef:"secret"}];}
 }});
 const r=await getCollaboratorMetrics(db,admin,"actor","AFFILIATE");
 assert.equal(value(r,"confirmedSales"),3);assert.equal(value(r,"uniqueBuyers"),2);assert.equal(value(r,"paidCents"),10000);assert.equal(value(r,"commissionCents"),1500);
 assert.equal(r.metrics.find(m=>m.key==="commissionCents").unit,"BRL_CENTS");
 assert.deepEqual(r.coupon,{code:"MULTI",commissionBps:1500});
 assert.equal(r.recent[0].title,"Venda confirmada");assert.ok(r.recent[0].description.includes("V1"));assert.equal(JSON.stringify(r).includes("secret"),false);
});
test("empty affiliate ledger reports zero not an estimate; inactive nonremoved collaborator is still reviewable",async()=>{
 const db=fixture({couponRedemption:{aggregate:async()=>({_count:{_all:0},_sum:{paidCents:null,commissionCents:null}}),groupBy:async()=>[],findMany:async()=>[]}},
 {...target,active:false});
 const r=await getCollaboratorMetrics(db,admin,"actor","AFFILIATE");
 assert.equal(r.collaborator.active,false);assert.ok(r.metrics.every(m=>m.value===0));assert.deepEqual(r.recent,[]);
});
test("metrics service rejects wrong area, removed targets, absent area membership and non-admin actors",async()=>{
 await assert.rejects(getCollaboratorMetrics({},admin,"actor",["SALES","CONTENT"]),{status:400});
 await assert.rejects(getCollaboratorMetrics({},admin,"actor","ADMIN"),{status:400});
 await assert.rejects(getCollaboratorMetrics({},admin,"../bad","SALES"),{status:400});
 await assert.rejects(getCollaboratorMetrics({}, {...admin,roles:["ADMIN","SALES"]},"actor","SALES"),{status:403});
 await assert.rejects(getCollaboratorMetrics({},target,"actor","CONTENT"),{status:403});
 await assert.rejects(getCollaboratorMetrics(fixture({}, {...target,roles:["SALES"]}),admin,"actor","AFFILIATE"),{status:404});
 await assert.rejects(getCollaboratorMetrics(fixture({}, {...target,removedAt:date}),admin,"actor","CONTENT"),{status:404});
});
test("only administrator role guard is attached to GET metrics; mixed roles cannot gain admin",async()=>{
 const router=require("../src/routes/StaffCollaboratorMetricsRoute");
 const layer=router.stack.find(l=>l.route);
 assert.equal(layer.route.path,"/collaborators/:studentId/metrics");assert.deepEqual({...layer.route.methods},{get:true});
 const gate=layer.route.stack[0].handle;
 for(const actor of [admin,target,{...admin,active:false},{...admin,removedAt:date},{...admin,roles:["ADMIN","SALES"]},null]){
  let passed=false,status;
  await gate({staff:actor},{status(n){status=n;return this;},json(){return this;}},()=>{passed=true;});
  assert.equal(passed,actor===admin);
  if(!passed)assert.equal(status,403);
 }
});
