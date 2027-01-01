const {test}=require("node:test");
const assert=require("node:assert/strict");
const {writeVerifiedInvoice,recordVerifiedInvoice,financeReport,settleCommission,monthStart}=require("../src/services/StaffFinanceService");
const admin={studentId:"admin",active:true,roles:["ADMIN"]};
const now=new Date("2026-12-24T12:00:00Z");
const input={paymentRef:"provider:invoice",accountId:"buyer",description:"Vestibule PRO",amountCents:2365,paymentMethod:"pix_automatic",billing:"monthly",dueAt:now,status:"PENDING"};
function fakeDb(){
  const invoices=new Map(),coupon={id:"coupon",sellerId:"seller",paymentRef:input.paymentRef,commissionCents:237,status:"CONFIRMED",settledAt:null,settlementRef:null};
  const audit=[];
  const db={
    billingInvoice:{findUnique:async({where})=>invoices.get(where.paymentRef)||null,create:async({data})=>{invoices.set(data.paymentRef,data);return data},update:async({where,data})=>{const row={...invoices.get(where.paymentRef),...data};invoices.set(where.paymentRef,row);return row}},
    couponRedemption:{
      findUnique:async({where})=>where.id===coupon.id?{...coupon}:null,
      updateMany:async({where,data})=>{if(where.id&&where.id!==coupon.id||where.paymentRef&&where.paymentRef!==coupon.paymentRef||where.status!==coupon.status||Object.hasOwn(where,"settledAt")&&where.settledAt!==coupon.settledAt)return {count:0};Object.assign(coupon,data);return {count:1}}
    },refundRequest:{findUnique:async()=>null},staffAudit:{create:async({data})=>{audit.push(data);return data}},$transaction:async(fn)=>fn(db),invoices,coupon,audit
  };
  return db;
}
test("verified invoice is idempotent, protects account and amount, preserves refund across late events",async()=>{
  const db=fakeDb();
  assert.equal((await recordVerifiedInvoice(db,input)).status,"PENDING");
  assert.equal((await recordVerifiedInvoice(db,{...input,status:"CONFIRMED",paidAt:now})).status,"CONFIRMED");
  assert.equal((await recordVerifiedInvoice(db,input)).status,"CONFIRMED");
  await assert.rejects(recordVerifiedInvoice(db,{...input,amountCents:1}),{status:409});
  await assert.rejects(recordVerifiedInvoice(db,{...input,accountId:"other"}),{status:409});
  assert.equal((await recordVerifiedInvoice(db,{...input,status:"REFUNDED",paidAt:now,refundedAt:now})).status,"REFUNDED");
  assert.equal(db.coupon.status,"REFUNDED");
  assert.equal((await recordVerifiedInvoice(db,{...input,status:"CONFIRMED",paidAt:now})).status,"REFUNDED");
  assert.equal(db.invoices.size,1);
  assert.equal(monthStart(now).toISOString(),"2026-12-01T03:00:00.000Z");
  await assert.rejects(writeVerifiedInvoice(db,{...input,status:"CONFIRMED"}),{status:400});
});
test("settlement is admin-only, explicit reference, audited, idempotent and no duplicate transfer",async()=>{
  const db=fakeDb();
  for(const role of ["SALES","AFFILIATE","CONTENT"])await assert.rejects(settleCommission(db,{...admin,roles:[role]},"coupon","ABC"),{status:403});
  await assert.rejects(settleCommission(db,admin,"coupon",""),{status:400});
  const row=await settleCommission(db,admin,"coupon","ABC");
  assert.equal(row.settlementRef,"ABC");assert.ok(row.settledAt);
  assert.equal(db.audit.length,1);assert.equal(db.audit[0].action,"COMMISSION_SETTLED");
  await settleCommission(db,admin,"coupon","ABC");assert.equal(db.audit.length,1);
  await assert.rejects(settleCommission(db,admin,"coupon","OTHER"),{status:409});
  db.coupon.settledAt=null;db.coupon.status="REFUNDED";
  await assert.rejects(settleCommission(db,admin,"coupon","ABC"),{status:409});
});
test("finance reporting gates permissions and uses confirmed amounts, overdue invoice due dates, and actual plan expiry",async()=>{
  const calls=[];
  const sum=(kind,q)=>{calls.push([kind,q]);return Promise.resolve({_count:{_all:0},_sum:{}})};
  const get=(kind,q)=>{calls.push([kind,q]);return Promise.resolve([])};
  const count=(kind,q)=>{calls.push([kind,q]);return Promise.resolve(0)};
  const db={billingInvoice:{aggregate:q=>sum("invoice",q),findMany:q=>get("invoiceList",q),count:q=>count("invoiceCount",q)},couponRedemption:{aggregate:q=>sum("commission",q),findMany:q=>get("commissionList",q),count:q=>count("commissionCount",q)},student:{count:q=>count("student",q)},institutionProfile:{count:q=>count("institution",q)},$transaction:(ops)=>Promise.all(ops)};
  const report=await financeReport(db,admin,{view:"overdue"},now);
  assert.equal(report.totals.received.amountCents,0);
  assert.equal(report.totals.overdue.count,0);
  assert.deepEqual(calls.find(c=>c[0]==="invoiceList")[1].where,{status:"PENDING",dueAt:{lt:now}});
  assert.ok(calls.some(([type,q])=>type==="student"&&q.where.planActive==="PRO"&&+q.where.planExpiresAt.gt===+now));
  assert.ok(calls.some(([type,q])=>type==="commission"&&q.where.settledAt===null&&q.where.status==="CONFIRMED"));
  await assert.rejects(financeReport(db,{...admin,roles:["SALES"]}),{status:403});
  await assert.rejects(financeReport(db,admin,{view:"unknown"}),{status:400});
});
test("every finance endpoint checks administrator role",()=>{
  const router=require("../src/routes/StaffFinanceRoute");
  for(const layer of router.stack.filter(l=>l.route)){
    const gate=layer.route.stack[0].handle;
    for(const role of ["ADMIN","SALES","AFFILIATE","CONTENT"]){let called=false,code;gate({staff:{...admin,roles:[role]}},{status(n){code=n;return this},json(){return this}},()=>{called=true});assert.equal(called,role==="ADMIN");if(!called)assert.equal(code,403);}
  }
});


test("manual finance reconciliation validates evidence, status and stale versions and records audit",async()=>{
  const {reconcileInvoice}=require("../src/services/StaffFinanceService");
  const db=fakeDb();
  const initial={...input,id:"invoice",updatedAt:now};
  let row={...initial};
  db.billingInvoice.findUnique=async({where})=>where.id===row.id?{...row}:null;
  db.billingInvoice.updateMany=async({where,data})=>{
    if(where.id!==row.id||where.status!==row.status||+where.updatedAt!==+row.updatedAt)return {count:0};
    row={...row,...data,updatedAt:new Date(+row.updatedAt+1)};return {count:1};
  };
  const payload={action:"receive",reference:"TEST-RECEIPT",reason:"Conferência externa",verified:true,expectedUpdatedAt:now.toISOString()};
  for(const role of ["SALES","CONTENT","AFFILIATE"])await assert.rejects(reconcileInvoice(db,{...admin,roles:[role]},row.id,payload,now),{status:403});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,verified:false},now),{status:400});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,reference:""},now),{status:400});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,action:"refund"},now),{status:409});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,action:"reschedule",dueAt:now.toISOString()},now),{status:400});
  await reconcileInvoice(db,admin,row.id,{...payload,action:"reschedule",dueAt:new Date(+now+86400000).toISOString()},now);
  assert.equal(row.status,"PENDING");assert.equal(+row.dueAt,+now+86400000);
  await assert.rejects(reconcileInvoice(db,admin,row.id,payload,now),{status:409});
  await reconcileInvoice(db,admin,row.id,{...payload,expectedUpdatedAt:row.updatedAt.toISOString()},now);
  assert.equal(row.status,"CONFIRMED");
  assert.equal(+row.paidAt,+now);
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,action:"cancel",expectedUpdatedAt:row.updatedAt.toISOString()},now),{status:409});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,action:"refund",occurredAt:new Date(+now-1).toISOString(),expectedUpdatedAt:row.updatedAt.toISOString()},now),{status:400});
  db.refundRequest.findUnique=async()=>({status:"PENDING_APPROVAL"});
  await assert.rejects(reconcileInvoice(db,admin,row.id,{...payload,action:"refund",expectedUpdatedAt:row.updatedAt.toISOString()},now),{status:409});
  db.refundRequest.findUnique=async()=>({status:"APPROVED"});
  await reconcileInvoice(db,admin,row.id,{...payload,action:"refund",expectedUpdatedAt:row.updatedAt.toISOString()},now);
  assert.equal(row.status,"REFUNDED");assert.equal(db.coupon.status,"REFUNDED");assert.equal(row.amountCents,initial.amountCents);
  assert.deepEqual(db.audit.map(x=>x.action),["INVOICE_RESCHEDULE","INVOICE_RECEIVE","INVOICE_REFUND"]);
  assert.equal(db.audit[2].details.reference,payload.reference);
  row={...initial};
  await reconcileInvoice(db,admin,row.id,{...payload,action:"cancel"},now);
  assert.equal(row.status,"CANCELED");
});
test("commission recovery requires an actually paid refunded commission and confirmed evidence",async()=>{
  const {recoverCommission}=require("../src/services/StaffFinanceService");
  const db=fakeDb();
  const payload={verified:true,reference:"TEST-RETURN",reason:"Devolução efetiva"};
  await assert.rejects(recoverCommission(db,{...admin,roles:["AFFILIATE"]},"coupon",payload,now),{status:403});
  await assert.rejects(recoverCommission(db,admin,"coupon",payload,now),{status:409});
  db.coupon.status="REFUNDED";db.coupon.settledAt=now;db.coupon.recoveredAt=null;
  const update=db.couponRedemption.updateMany;
  db.couponRedemption.updateMany=async({where,data})=>{
    assert.deepEqual(where.settledAt,{not:null});assert.equal(where.recoveredAt,null);
    if(db.coupon.recoveredAt)return {count:0};
    return update({where:{id:where.id,status:where.status},data});
  };
  await assert.rejects(recoverCommission(db,admin,"coupon",{...payload,verified:false},now),{status:400});
  await recoverCommission(db,admin,"coupon",payload,now);
  assert.equal(db.coupon.recoveryRef,"TEST-RETURN");assert.equal(db.audit[0].action,"COMMISSION_RECOVERED");
  await assert.rejects(recoverCommission(db,admin,"coupon",payload,now),{status:409});
});
test("verified gateway net and received amounts are recorded and late events do not erase credits",async()=>{
 const db=fakeDb();
 const payment={...input,status:"CONFIRMED",paidAt:now,gatewayNetCents:2240,gatewayReceivedCents:0};
 const row=await writeVerifiedInvoice(db,payment);assert.equal(row.gatewayNetCents,2240);assert.equal(row.gatewayReceivedCents,0);assert.equal(row.amountCents,2365);
 const later=await writeVerifiedInvoice(db,{...payment,gatewayReceivedCents:2240});assert.equal(later.gatewayReceivedCents,2240);
 const repeated=await writeVerifiedInvoice(db,payment);assert.equal(repeated.gatewayReceivedCents,2240);
 const invalid=await writeVerifiedInvoice(db,{...payment,gatewayNetCents:99999,gatewayReceivedCents:0});assert.equal(invalid.gatewayNetCents,2240);
});

test("approved refunds awaiting gateway appear in a separate list and never count as refunded",async()=>{
 const pending={id:"approved",status:"CONFIRMED",amountCents:42410,refundRequest:{status:"APPROVED",ticketId:"ticket"}};
 const sum=q=>Promise.resolve({_count:{_all:q.where.refundRequest?1:0},_sum:{amountCents:q.where.refundRequest?42410:0}});
 const db={billingInvoice:{aggregate:sum,findMany:async({where})=>{assert.equal(where.refundRequest.is.status,"APPROVED");return [{...pending}]},count:async()=>1},couponRedemption:{aggregate:()=>Promise.resolve({_count:{_all:0},_sum:{}})},student:{count:async()=>0},institutionProfile:{count:async()=>0},staffAudit:{findMany:async()=>[]},$transaction:ops=>Promise.all(ops)};
 let report=await financeReport(db,admin,{view:"refund_pending"},now);
 assert.equal(report.totals.refunds.amountCents,0);assert.equal(report.totals.refundPending.amountCents,42410);assert.equal(report.items[0].financialRefundStatus,"NOT_SENT");
 db.staffAudit.findMany=async()=>[{targetId:"approved",action:"SUPPORT_REFUND_DISPATCH_RESULT",details:{status:"PROCESSING"}}];
 report=await financeReport(db,admin,{view:"refund_pending"},now);
 assert.equal(report.items[0].financialRefundStatus,"PROCESSING");assert.equal(report.totals.refunds.amountCents,0);
});
