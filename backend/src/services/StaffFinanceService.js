const {hasStaffRole}=require("./staffRoles");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const validId=(v,n=240)=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=n&&!/[\p{Cc}\p{Cf}]/u.test(v);
const statuses=["PENDING","CONFIRMED","REFUNDED","CANCELED"];
const methods=["card","pix","pix_automatic"];
function date(v){if(v==null)return null;const d=new Date(v);if(!Number.isFinite(+d))throw fail("Data inválida.");return d;}
function admin(staff){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso não autorizado.",403);}
function monthStart(now){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit"}).formatToParts(now);
  return new Date(parts.find(x=>x.type==="year").value+"-"+parts.find(x=>x.type==="month").value+"-01T03:00:00.000Z");
}
// Server-only input from a verified provider event; never exposed to a browser.
// The caller owns provider signature verification, status and amount checks.
async function writeVerifiedInvoice(tx,input){
  const {paymentRef,accountId,description,amountCents,status,paymentMethod=null,billing=null}=input||{};
  if(!validId(paymentRef)||!validId(accountId)||!validId(description,180)||!Number.isSafeInteger(amountCents)||amountCents<=0||amountCents>2147483647||!statuses.includes(status)||(paymentMethod!==null&&!methods.includes(paymentMethod))||(billing!==null&&!["monthly","annual","one_time"].includes(billing)))throw fail("Dados da cobrança inválidos.");
  const dueAt=date(input.dueAt),paidAt=date(input.paidAt),refundedAt=date(input.refundedAt);
  const net=input.gatewayNetCents,credited=input.gatewayReceivedCents;
  const gateway=Number.isSafeInteger(net)&&net>=0&&net<=amountCents&&Number.isSafeInteger(credited)&&credited>=0&&credited<=net?{gatewayNetCents:net,gatewayReceivedCents:credited}:{};
  if((["CONFIRMED","REFUNDED"].includes(status))!==Boolean(paidAt)|| (status==="REFUNDED"&&!refundedAt)|| (status!=="REFUNDED"&&refundedAt)|| (refundedAt&&+refundedAt<+paidAt))throw fail("Datas da cobrança inconsistentes.");
  const prior=await tx.billingInvoice.findUnique({where:{paymentRef}});
  if(!prior)return tx.billingInvoice.create({data:{paymentRef,accountId,description,amountCents,status,paymentMethod,billing,dueAt,paidAt,refundedAt,...gateway}});
  if(prior.accountId!==accountId||prior.amountCents!==amountCents)throw fail("Referência já associada a outra cobrança.",409);
  if(prior.status===status){if(status==="CONFIRMED"&&gateway.gatewayNetCents!=null){const gatewayReceivedCents=Math.min(net,Math.max(prior.gatewayReceivedCents??0,credited));if(prior.gatewayNetCents!==net||prior.gatewayReceivedCents!==gatewayReceivedCents)return tx.billingInvoice.update({where:{paymentRef},data:{gatewayNetCents:net,gatewayReceivedCents}});}return prior;}
  if(prior.status==="REFUNDED"||prior.status==="CANCELED"||(prior.status==="CONFIRMED"&&status!=="REFUNDED"))return prior; // late duplicate/out-of-order event
  return tx.billingInvoice.update({where:{paymentRef},data:{status,paidAt:prior.paidAt??paidAt,refundedAt,dueAt:prior.dueAt??dueAt,paymentMethod:prior.paymentMethod??paymentMethod,...(status==="CONFIRMED"?gateway:{})}});
}
async function recordVerifiedInvoice(db,input){
  for(let n=0;n<4;n++){
    try{return await db.$transaction(async tx=>{
      const invoice=await writeVerifiedInvoice(tx,input);
      if(invoice.status==="REFUNDED")await tx.couponRedemption.updateMany({where:{paymentRef:invoice.paymentRef,status:"CONFIRMED"},data:{status:"REFUNDED",refundRecordedAt:new Date(),refundSeenAt:null}});
      return invoice;
    },{isolationLevel:"Serializable"});}
    catch(e){if(!["P2034","P2002"].includes(e.code)||n===3)throw e;}
  }
}
// The admin can record reconciliation of an already completed external transfer.
// This does not initiate a transfer or access any banking details.
async function settleCommission(db,staff,id,reference){
  admin(staff);
  const ref=typeof reference==="string"?reference.trim():"";
  if(!validId(id)||!validId(ref,160))throw fail("Informe a referência do pagamento já realizado.");
  return db.$transaction(async tx=>{
    const row=await tx.couponRedemption.findUnique({where:{id},select:{id:true,status:true,commissionCents:true,settledAt:true,settlementRef:true,sellerId:true}});
    if(!row)throw fail("Comissão não encontrada.",404);
    if(row.settledAt){if(row.settlementRef===ref)return row;throw fail("Comissão já conciliada.",409);}
    if(row.status!=="CONFIRMED"||row.commissionCents<=0)throw fail("Não há comissão a pagar neste registro.",409);
    const settledAt=new Date();
    const result=await tx.couponRedemption.updateMany({where:{id,status:"CONFIRMED",settledAt:null,commissionCents:{gt:0}},data:{settledAt,settlementRef:ref}});
    if(result.count!==1)throw fail("Comissão alterada. Atualize a página.",409);
    await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"COMMISSION_SETTLED",targetType:"CouponRedemption",targetId:id,details:{amountCents:row.commissionCents,sellerId:row.sellerId,reference:ref}}});
    return {...row,settledAt,settlementRef:ref};
  });
}
// Manual reconciliation records facts verified outside the platform; never sends or refunds money.
const manualActions={receive:"CONFIRMED",refund:"REFUNDED",cancel:"CANCELED",reschedule:"PENDING"};
function evidence(input){
  const reference=typeof input?.reference==="string"?input.reference.trim():"";
  const reason=typeof input?.reason==="string"?input.reason.trim():"";
  if(input?.verified!==true||!validId(reference,160)||!validId(reason,300))throw fail("Confirme a operação e informe referência e motivo.");
  return {reference,reason};
}
async function serial(db,fn){
  for(let n=0;n<4;n++)try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code!=="P2034"||n===3)throw e;}
}
async function reconcileInvoice(db,staff,id,input,now=new Date()){
  admin(staff);
  const {reference,reason}=evidence(input),action=input.action;
  if(!validId(id)||!Object.hasOwn(manualActions,action)||!validId(input.expectedUpdatedAt,60))throw fail("Operação inválida.");
  const expected=date(input.expectedUpdatedAt);
  const operationAt=action==="reschedule"?date(input.dueAt):date(input.occurredAt)||now;
  if(!operationAt||(action==="reschedule"?+operationAt<=+now:+operationAt>+now))throw fail(action==="reschedule"?"Informe um novo vencimento futuro.":"A data da operação não pode estar no futuro.");
  return serial(db,async tx=>{
    const row=await tx.billingInvoice.findUnique({where:{id}});
    if(!row)throw fail("Cobrança não encontrada.",404);
    if(row.paymentRef?.startsWith("asaas-sandbox:"))throw fail("A cobrança do gateway deve ser conciliada pelo próprio gateway.",409);
    if(+row.updatedAt!==+expected)throw fail("Cobrança atualizada. Recarregue antes de registrar.",409);
    if(action==="refund"?row.status!=="CONFIRMED":row.status!=="PENDING")throw fail("Operação incompatível com a situação da cobrança.",409);
    if(action==="refund"&&(!row.paidAt||+operationAt<+row.paidAt))throw fail("Estorno não pode anteceder o pagamento.");
    if(action==="refund"){const request=await tx.refundRequest.findUnique({where:{invoiceId:id},select:{status:true}});if(request&&request.status!=="APPROVED")throw fail("Existe uma solicitação de estorno que precisa de aprovação administrativa antes da conciliação.",409);}
    const data={status:manualActions[action]};
    if(action==="receive")data.paidAt=operationAt;
    if(action==="refund")data.refundedAt=operationAt;
    if(action==="reschedule")data.dueAt=operationAt;
    const result=await tx.billingInvoice.updateMany({where:{id,status:row.status,updatedAt:expected},data});
    if(result.count!==1)throw fail("Cobrança atualizada. Recarregue antes de registrar.",409);
    if(action==="refund")await tx.couponRedemption.updateMany({where:{paymentRef:row.paymentRef,status:"CONFIRMED"},data:{status:"REFUNDED",refundRecordedAt:now,refundSeenAt:null}});
    await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"INVOICE_"+action.toUpperCase(),targetType:"BillingInvoice",targetId:id,details:{reference,reason,amountCents:row.amountCents,previousStatus:row.status,status:data.status,operationAt:operationAt.toISOString(),previousDueAt:row.dueAt?.toISOString()??null}}});
    return {id,status:data.status};
  });
}
async function recoverCommission(db,staff,id,input,now=new Date()){
  admin(staff);
  const {reference,reason}=evidence(input);
  if(!validId(id))throw fail("Comissão inválida.");
  return serial(db,async tx=>{
    const row=await tx.couponRedemption.findUnique({where:{id}});
    if(!row)throw fail("Comissão não encontrada.",404);
    if(row.recoveredAt)throw fail("Devolução já conciliada.",409);
    if(row.status!=="REFUNDED"||!row.settledAt||row.commissionCents<=0)throw fail("Não há comissão estornada a recuperar.",409);
    const result=await tx.couponRedemption.updateMany({where:{id,status:"REFUNDED",settledAt:{not:null},recoveredAt:null,commissionCents:{gt:0}},data:{recoveredAt:now,recoveryRef:reference}});
    if(result.count!==1)throw fail("Comissão alterada. Atualize a página.",409);
    await tx.staffAudit.create({data:{actorStudentId:staff.studentId,action:"COMMISSION_RECOVERED",targetType:"CouponRedemption",targetId:id,details:{amountCents:row.commissionCents,sellerId:row.sellerId,reference,reason}}});
    return {id,recoveredAt:now,recoveryRef:reference};
  });
}
async function movementDetails(db,staff,type,id){
  admin(staff);
  if(!["invoice","commission"].includes(type)||!validId(id))throw fail("Registro inválido.");
  const invoice=type==="invoice";
  const row=await (invoice?db.billingInvoice:db.couponRedemption).findUnique({where:{id},select:{id:true,paymentRef:true}});
  if(!row)throw fail("Movimentação não encontrada.",404);
  const history=await db.staffAudit.findMany({where:{targetType:invoice?"BillingInvoice":"CouponRedemption",targetId:id},select:{action:true,details:true,createdAt:true},orderBy:{createdAt:"desc"},take:30});
  const request=invoice?await db.refundRequest.findUnique({where:{invoiceId:id},select:{status:true,ticketId:true}}):null;
  return {paymentRef:row.paymentRef,history,refundRequest:request};
}
const amount=(r,key)=>r._sum?.[key]??0;
const summary=(r,key)=>({count:r._count._all,amountCents:amount(r,key)});
const paging=(query)=>{
  const number=(v,def,max)=>v==null?def:/^\d+$/.test(String(v))&&Number(v)>=1&&Number(v)<=max?Number(v):null;
  const page=number(query.page,1,100000),pageSize=number(query.pageSize,20,100),view=query.view??"all";
  if(!page||!pageSize||!["all","received","pending","overdue","refunds","refund_pending","canceled","commissions","settled","reversed","recovered"].includes(view)|| (query.search!=null&&typeof query.search!=="string"))throw fail("Filtros inválidos.");
  return {page,pageSize,view,search:(query.search||"").trim().slice(0,100),skip:(page-1)*pageSize};
};
async function financeReport(db,staff,query={},now=new Date()){
  admin(staff);
  const p=paging(query);
  const received={status:"CONFIRMED"},pending={status:"PENDING",OR:[{dueAt:null},{dueAt:{gte:now}}]},overdue={status:"PENDING",dueAt:{lt:now}},refunds={status:"REFUNDED"},refundPending={status:"CONFIRMED",refundRequest:{is:{status:"APPROVED"}}};
  const owed={status:"CONFIRMED",commissionCents:{gt:0},settledAt:null},settled={status:"CONFIRMED",commissionCents:{gt:0},settledAt:{not:null}},reversed={status:"REFUNDED",commissionCents:{gt:0},settledAt:{not:null},recoveredAt:null},recovered={...reversed,recoveredAt:{not:null}};
  const active={role:"STUDENT",status:"ACTIVE",staffAccess:{is:null},planActive:{in:["PRO","PREMIUM"]}};
  const paymentFilters={all:{},received,pending,overdue,refunds,refund_pending:refundPending,canceled:{status:"CANCELED"}};
  const commissionFilters={commissions:owed,settled,reversed,recovered};
  const isCommission=Object.hasOwn(commissionFilters,p.view);
  const contains={contains:p.search,mode:"insensitive"};
  const where={...(isCommission?commissionFilters[p.view]:paymentFilters[p.view])};
  if(p.search)where.AND=[{OR:isCommission?[{promoCode:contains},{seller:{is:{username:contains}}},{buyer:{is:{name:contains}}}]:[{description:contains},{paymentRef:contains},{account:{is:{name:contains}}},{account:{is:{email:contains}}}]}];
  const gross=db.billingInvoice.aggregate({where:{status:{in:["CONFIRMED","REFUNDED"]}},_sum:{amountCents:true},_count:{_all:true}});
  const agg=where=>db.billingInvoice.aggregate({where,_sum:{amountCents:true},_count:{_all:true}});
  const gatewayAgg=where=>db.billingInvoice.aggregate({where:{...where,gatewayNetCents:{not:null}},_sum:{amountCents:true,gatewayNetCents:true,gatewayReceivedCents:true},_count:{_all:true}});
  const gatewaySummary=(known,total)=>({count:known._count._all,unknownCount:Math.max(0,total._count._all-known._count._all),grossCents:amount(known,"amountCents"),feeCents:amount(known,"amountCents")-amount(known,"gatewayNetCents"),netCents:amount(known,"gatewayNetCents"),creditedCents:amount(known,"gatewayReceivedCents"),toReceiveCents:Math.max(0,amount(known,"gatewayNetCents")-amount(known,"gatewayReceivedCents"))});
  const comm=where=>db.couponRedemption.aggregate({where,_sum:{commissionCents:true},_count:{_all:true}});
  const selectInvoice={id:true,paymentRef:true,description:true,amountCents:true,gatewayNetCents:true,gatewayReceivedCents:true,status:true,paymentMethod:true,billing:true,dueAt:true,paidAt:true,refundedAt:true,createdAt:true,updatedAt:true,refundRequest:{select:{status:true,ticketId:true}},account:{select:{name:true,email:true,role:true}}};
  const selectCommission={id:true,promoCode:true,paidCents:true,commissionCents:true,billing:true,paymentMethod:true,createdAt:true,settledAt:true,settlementRef:true,recoveredAt:true,recoveryRef:true,status:true,seller:{select:{username:true,student:{select:{name:true}}}},buyer:{select:{name:true}}};
  const table=isCommission?db.couponRedemption:db.billingInvoice;
  const [g,net,month,pend,late,ref,unpaid,paid,claw,returned,pro,premium,unknown,expired,institutions,items,total,gatewayHistory,gatewayMonth,refundOpen]=await db.$transaction([
    gross,agg(received),agg({...received,paidAt:{gte:monthStart(now)}}),agg(pending),agg(overdue),agg(refunds),
    comm(owed),comm(settled),comm(reversed),comm(recovered),
    db.student.count({where:{...active,planActive:"PRO",planExpiresAt:{gt:now}}}),
    db.student.count({where:{...active,planActive:"PREMIUM",planExpiresAt:{gt:now}}}),
    db.student.count({where:{...active,planExpiresAt:null}}),
    db.student.count({where:{...active,planExpiresAt:{lte:now}}}),
    db.institutionProfile.count({where:{planStatus:"ACTIVE",institution:{is:{status:"ACTIVE"}},OR:[{planEndsAt:null},{planEndsAt:{gt:now}}]}}),
    table.findMany({where,select:isCommission?selectCommission:selectInvoice,skip:p.skip,take:p.pageSize,orderBy:[{createdAt:"desc"},{id:"desc"}]}),
    table.count({where}),gatewayAgg(received),gatewayAgg({...received,paidAt:{gte:monthStart(now)}}),agg(refundPending)
  ],{isolationLevel:"RepeatableRead"});
  const openIds=isCommission?[]:items.filter(r=>r.status==="CONFIRMED"&&r.refundRequest?.status==="APPROVED").map(r=>r.id);
  if(openIds.length){
    const rows=await db.staffAudit.findMany({where:{targetType:"BillingInvoice",targetId:{in:openIds},action:{in:["GATEWAY_REFUND_REQUESTED","GATEWAY_REFUND_SENT","GATEWAY_REFUND_NOT_SENT","GATEWAY_REFUND_UNCERTAIN","SUPPORT_REFUND_DISPATCH_RESULT"]}},select:{targetId:true,action:true,details:true},orderBy:[{createdAt:"desc"},{id:"desc"}],distinct:["targetId"]});
    const states=new Map(rows.map(r=>[r.targetId,r.action==="SUPPORT_REFUND_DISPATCH_RESULT"?r.details?.status:r.action==="GATEWAY_REFUND_SENT"?"PROCESSING":r.action==="GATEWAY_REFUND_NOT_SENT"?"NOT_SENT":r.action==="GATEWAY_REFUND_UNCERTAIN"?"UNCONFIRMED":"PROCESSING"]));
    for(const item of items)if(openIds.includes(item.id))item.financialRefundStatus=states.get(item.id)||"NOT_SENT";
  }
  return {asOf:now,totals:{gross:summary(g,"amountCents"),received:summary(net,"amountCents"),gateway:gatewaySummary(gatewayHistory,net),gatewayMonth:gatewaySummary(gatewayMonth,month),month:summary(month,"amountCents"),pending:summary(pend,"amountCents"),overdue:summary(late,"amountCents"),refunds:summary(ref,"amountCents"),refundPending:summary(refundOpen,"amountCents"),commissionDue:summary(unpaid,"commissionCents"),commissionSettled:summary(paid,"commissionCents"),commissionReversed:summary(claw,"commissionCents"),commissionRecovered:summary(returned,"commissionCents"),subscriptions:{pro,premium,unknown,expired,institutions}},items,total,page:p.page,pageSize:p.pageSize,view:p.view};
}
module.exports={writeVerifiedInvoice,recordVerifiedInvoice,financeReport,settleCommission,reconcileInvoice,recoverCommission,movementDetails,monthStart};
