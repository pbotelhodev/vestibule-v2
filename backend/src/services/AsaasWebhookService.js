const {client,allowlisted,fail}=require("./AsaasClient");
const {writeVerifiedInvoice}=require("./StaffFinanceService");
const {recordConfirmedRedemption}=require("./StaffCommissionService");
const {effectivePlan}=require("./subscriptionPeriod");
const {addMonths,userAllowed,cancelPixSubscription,premiumTermFingerprint}=require("./AsaasOrderService");
const id=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,160}$/.test(v)?v:null;
// Asaas event IDs include ampersands (e.g. evt_<hash>&<sequence>); never use them in URL paths.
const eventId=v=>typeof v==="string"&&/^[a-zA-Z0-9_.:&-]{1,240}$/.test(v);
const cents=v=>typeof v==="number"&&Number.isFinite(v)?Math.round(v*100):null;
const confirmed=new Set(["CONFIRMED","RECEIVED"]);
const netOf=p=>{const net=cents(p.netValue),gross=cents(p.value);return net!==null&&gross!==null&&net>=0&&net<=gross?net:null;};
const financialEvents=new Set(["PAYMENT_CONFIRMED","PAYMENT_RECEIVED","PAYMENT_REFUNDED","PAYMENT_DELETED","PAYMENT_OVERDUE","PAYMENT_CREATED","PAYMENT_UPDATED","PAYMENT_CHARGEBACK_REQUESTED","PAYMENT_CHARGEBACK_DISPUTE","PAYMENT_PARTIALLY_REFUNDED","PAYMENT_REFUND_IN_PROGRESS"]);
const ref=paymentId=>"asaas-sandbox:"+paymentId;
const periodSnapshot=student=>({planActive:student.planActive,planExpiresAt:student.planExpiresAt?.toISOString?.()??null,planStartedAt:student.planStartedAt?.toISOString?.()??null,planPaidCents:student.planPaidCents??null});
function matchOrder(order,payment){
 if(!order||!id(payment.id)||!id(payment.customer)||cents(payment.value)!==order.amountCents)return false;
 if((order.installmentCount??1)>1)return payment.aggregate===true&&payment.id===order.providerInstallmentId&&payment.installment===order.providerInstallmentId&&payment.customer===order.customerId&&payment.billingType==="CREDIT_CARD"&&payment.externalReference===order.id;
 if(order.billing==="one_time"&&order.providerPaymentId&&payment.id!==order.providerPaymentId)return false;
 if(payment.billingType!==(order.paymentMethod==="card"?"CREDIT_CARD":"PIX"))return false;
 if(order.paymentMethod==="card"){
  if(order.customerId&&payment.customer!==order.customerId)return false;
  if(payment.externalReference&&/^[a-f0-9]{32}$/.test(payment.externalReference)&&payment.externalReference!==order.id)return false;
  return Boolean(order.providerCheckoutId&&payment.checkoutSession===order.providerCheckoutId||order.providerSubscriptionId&&payment.subscription===order.providerSubscriptionId||order.customerId&&!order.providerCheckoutId&&(order.providerPaymentId===payment.id||payment.externalReference===order.id));
 }
 if(!order.customerId||payment.customer!==order.customerId)return false;
 if(order.providerPaymentId===payment.id)return true;
 if(order.providerCheckoutId&&payment.checkoutSession===order.providerCheckoutId)return true;
 if(order.providerSubscriptionId&&payment.subscription===order.providerSubscriptionId)return true;
 if(payment.externalReference===order.id)return true;
 // First Pix Automatic journey may not expose a payment ID in creation response;
 // this customer is created exclusively for one order and never reused.
 return order.paymentMethod==="pix_automatic"&&!!order.providerAuthorizationId&&(!order.providerSubscriptionId||payment.subscription===order.providerSubscriptionId);
}
async function locatePayment(tx,payment){
 const candidates=[];
 for(const [key,value] of [["providerPaymentId",payment.id],["providerInstallmentId",payment.installment],["providerSubscriptionId",payment.subscription],["providerCheckoutId",payment.checkoutSession],["id",payment.externalReference]])if(id(value))candidates.push({[key]:value});
 if(!candidates.length)return null;
 let orders=await tx.asaasOrder.findMany({where:{OR:candidates},take:3});
 if(!orders.length&&id(payment.customer))orders=await tx.asaasOrder.findMany({where:{customerId:payment.customer,paymentMethod:"pix_automatic"},take:3});
 if(!orders.length)return null;
 if(orders.length!==1)throw fail("Pagamento exige conciliação de referência, método ou valor.",409);
 const order=orders[0];
 if((order.installmentCount??1)>1){if(!order.providerInstallmentId||payment.installment!==order.providerInstallmentId||payment.customer!==order.customerId||payment.billingType!=="CREDIT_CARD")throw fail("Parcelamento ainda não conciliado.",409);}
 else if(!matchOrder(order,payment))throw fail("Pagamento exige conciliação de referência, método ou valor.",409);
 return orders[0];
}
async function verifiedInstallment(order,api){
 const group=id(order.providerInstallmentId),count=order.installmentCount;
 if(!group||!Number.isInteger(count)||count<2||count>10)throw fail("Parcelamento ainda não conciliado.",409);
 let list;
 try{list=await api.get("/installments/"+group+"/payments?limit=100");}catch(e){if(e.providerStatus===404&&order.status==="CANCELED")return {id:group,customer:order.customerId,installment:group,externalReference:order.id,billingType:"CREDIT_CARD",value:order.amountCents/100,status:"CANCELED",aggregate:true};throw e;}
 const payments=list?.data;
 if(!Array.isArray(payments)||payments.length!==count||list.hasMore||new Set(payments.map(p=>p.id)).size!==count||payments.some(p=>!id(p.id)||p.installment!==group||p.customer!==order.customerId||p.billingType!=="CREDIT_CARD"||p.externalReference&&p.externalReference!==order.id||cents(p.value)==null||cents(p.value)<=0)||payments.reduce((sum,p)=>sum+cents(p.value),0)!==order.amountCents)throw fail("Parcelamento exige validação de valor e referências.",409);
 const states=payments.map(p=>p.status);
 const status=states.every(s=>confirmed.has(s))?"CONFIRMED":states.every(s=>s==="REFUNDED")?"REFUNDED":states.every(s=>["CANCELED","DELETED"].includes(s))?"CANCELED":states.some(s=>["REFUNDED","PARTIALLY_REFUNDED","REFUND_REQUESTED","REFUND_IN_PROGRESS","CHARGEBACK_REQUESTED","CHARGEBACK_DISPUTE"].includes(s))?"PARTIALLY_REFUNDED":"PENDING";
 const nets=payments.map(netOf),known=nets.every(n=>n!==null);
 return {id:group,customer:order.customerId,installment:group,externalReference:order.id,billingType:"CREDIT_CARD",value:order.amountCents/100,status,aggregate:true,refunds:payments.flatMap(p=>Array.isArray(p.refunds)?p.refunds.filter(r=>typeof r?.status==="string").map(r=>({status:r.status})):[]),...(known?{netValue:nets.reduce((a,n)=>a+n,0)/100,receivedNetCents:payments.reduce((a,p,i)=>a+(p.status==="RECEIVED"?nets[i]:0),0)}:{})};
}
async function applyPayment(tx,order,payment,now,env){
 if(!allowlisted(order.accountId,env))throw fail("Conta fora da homologação.",403);
 if(!matchOrder(order,payment))throw fail("Pagamento não corresponde ao pedido.",409);
 const previous=await tx.asaasPayment.findUnique({where:{id:payment.id}});
 if(previous&&previous.orderId!==order.id)throw fail("Pagamento já vinculado a outro pedido.",409);
 if(!previous&&!order.recurring&&await tx.asaasPayment.findFirst({where:{orderId:order.id,status:"CONFIRMED"},select:{id:true}}))throw fail("Já existe uma cobrança confirmada para este pedido.",409);
 const attempt=order.billing==="one_time";
 if(attempt&&(order.plan!=="FREE"||order.amountCents!==500||order.recurring||order.sellerId||order.promoCode||(order.installmentCount??1)!==1||!["pix","card"].includes(order.paymentMethod)))throw fail("Pedido de tentativa avulsa inválido.",409);
 if(attempt&&(!previous||!["CONFIRMED","REFUNDED"].includes(previous.status))&&["CONFIRMED","REFUNDED"].includes(order.status))throw fail("Tentativa já conciliada.",409);
 const paymentRef=ref(payment.id);
 const gatewayNetCents=netOf(payment);
 const gatewayReceivedCents=payment.aggregate?payment.receivedNetCents:payment.status==="RECEIVED"?gatewayNetCents:0;
 const invoiceData={paymentRef,accountId:order.accountId,description:attempt?"Vestibule - tentativa avulsa (SANDBOX)":"Vestibule "+order.plan+" (SANDBOX)",amountCents:order.amountCents,paymentMethod:order.paymentMethod,billing:order.billing,...(gatewayNetCents!==null&&Number.isSafeInteger(gatewayReceivedCents)?{gatewayNetCents,gatewayReceivedCents}:{})};
 if(confirmed.has(payment.status)){
  if(previous?.status==="REFUNDED")return;
  if(previous?.status==="CONFIRMED"){await writeVerifiedInvoice(tx,{...invoiceData,status:"CONFIRMED",paidAt:previous.paidAt??now});if(attempt&&order.status==="REVIEW")await tx.asaasOrder.update({where:{id:order.id},data:{status:"CONFIRMED"}});return;}
  // Commit invoice, commission and entitlement in one serializable transaction.
  const student=await tx.student.findUnique({where:{id:order.accountId}});userAllowed(student,env);
  if(attempt){
   const invoice=await writeVerifiedInvoice(tx,{...invoiceData,status:"CONFIRMED",paidAt:now});
   if(invoice.status!=="CONFIRMED")throw fail("Cobrança não pode ser ativada.",409);
   const data={orderId:order.id,amountCents:500,status:"CONFIRMED",paidAt:invoice.paidAt??now};
   await tx.asaasPayment.upsert({where:{id:payment.id},create:{id:payment.id,...data},update:data});
   await tx.asaasOrder.update({where:{id:order.id},data:{status:"CONFIRMED",qrPayload:null,qrImage:null}});
   return;
  }
  const replacingPremium=effectivePlan(student,now)==="premium"&&order.plan==="PRO";
  if(replacingPremium&&(!order.premiumReplacementTerm||order.premiumReplacementConsumedAt||order.premiumReplacementTerm!==premiumTermFingerprint(student)))throw fail("Pagamento exige análise: o Premium vigente não corresponde à troca autorizada.",409);
  const snapshot=periodSnapshot(student);
  const same=effectivePlan(student,now)===order.plan.toLowerCase();
  const start=new Date(now);
  const base=same&&student.planExpiresAt&&+new Date(student.planExpiresAt)>+now?new Date(student.planExpiresAt):start;
  const end=addMonths(base,order.billing==="annual"?12:1);
  // Existing commission policy handles first automatic Pix, recurring card and
  // immutable attribution. Adapter executes its internal transaction on this tx.
  if(order.sellerId&&order.promoCode){
   await recordConfirmedRedemption({$transaction:fn=>fn(tx),couponRedemption:tx.couponRedemption},{paymentRef,buyerId:order.accountId,sellerId:order.sellerId,promoCode:order.promoCode,plan:order.plan,billing:order.billing,paidCents:order.amountCents,paymentMethod:order.paymentMethod});
  }
  const invoice=await writeVerifiedInvoice(tx,{...invoiceData,status:"CONFIRMED",paidAt:start});
  if(invoice.status!=="CONFIRMED")throw fail("Cobrança não pode ser ativada.",409);
  const data={orderId:order.id,amountCents:order.amountCents,status:"CONFIRMED",paidAt:invoice.paidAt??start,termStart:invoice.paidAt??start,termEnd:end,previousTerm:snapshot};
  await tx.asaasPayment.upsert({where:{id:payment.id},create:{id:payment.id,...data},update:data});
  await tx.student.update({where:{id:order.accountId},data:{planActive:order.plan,planStartedAt:data.termStart,planExpiresAt:end,planPaidCents:order.amountCents}});
  await tx.asaasOrder.update({where:{id:order.id},data:{status:"CONFIRMED",qrPayload:null,qrImage:null,...(order.premiumReplacementTerm&&!order.premiumReplacementConsumedAt?{premiumReplacementConsumedAt:now}:{}),...(id(payment.subscription)&&order.recurring?{providerSubscriptionId:payment.subscription}:{})}});
  return;
 }
 if(payment.status==="REFUNDED"){
  if(previous?.status==="REFUNDED")return;
  if(previous?.status!=="CONFIRMED"){
   // A refund can precede a delayed confirmation webhook. Record terminal
   // payment without granting any entitlement or inventing payment history.
   await tx.asaasPayment.upsert({where:{id:payment.id},create:{id:payment.id,orderId:order.id,amountCents:order.amountCents,status:"REFUNDED"},update:{status:"REFUNDED"}});
   const paidDay=payment.paymentDate||payment.confirmedDate||null;
   if(typeof paidDay==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(paidDay)){
    const paidAt=new Date(paidDay+"T00:00:00-03:00");
    if(Number.isFinite(+paidAt)&&paidAt<=now)await writeVerifiedInvoice(tx,{...invoiceData,status:"REFUNDED",paidAt,refundedAt:now});
   }
   await tx.asaasOrder.update({where:{id:order.id},data:{status:"REFUNDED",qrPayload:null,qrImage:null}});
   return;
  }
  const invoice=await writeVerifiedInvoice(tx,{...invoiceData,status:"REFUNDED",paidAt:previous.paidAt,refundedAt:now});
  if(invoice.status!=="REFUNDED")throw fail("Estorno requer conciliação.",409);
  if(attempt){
   await tx.asaasPayment.update({where:{id:payment.id},data:{status:"REFUNDED"}});
   await tx.asaasOrder.update({where:{id:order.id},data:{status:"REFUNDED",qrPayload:null,qrImage:null}});
   return;
  }
  await tx.couponRedemption.updateMany({where:{paymentRef,status:"CONFIRMED"},data:{status:"REFUNDED",refundRecordedAt:now,refundSeenAt:null}});
  const snapshot=previous.previousTerm;
  let restore={planActive:"FREE",planExpiresAt:null,planStartedAt:null,planPaidCents:null};
  if(snapshot?.planActive&&snapshot.planExpiresAt&&+new Date(snapshot.planExpiresAt)>+now){
   const oldRefund=await tx.asaasPayment.findFirst({where:{status:"REFUNDED",termStart:snapshot.planStartedAt?new Date(snapshot.planStartedAt):undefined,termEnd:new Date(snapshot.planExpiresAt),order:{accountId:order.accountId}},select:{id:true}});
   if(!oldRefund)restore={planActive:snapshot.planActive,planExpiresAt:new Date(snapshot.planExpiresAt),planStartedAt:snapshot.planStartedAt?new Date(snapshot.planStartedAt):null,planPaidCents:snapshot.planPaidCents??null};
  }
  // Never revoke a later renewal, administrator entitlement or other unrelated plan.
  await tx.student.updateMany({where:{id:order.accountId,planActive:order.plan,planStartedAt:previous.termStart,planExpiresAt:previous.termEnd,planPaidCents:order.amountCents},data:restore});
  await tx.asaasPayment.update({where:{id:payment.id},data:{status:"REFUNDED"}});
  await tx.asaasOrder.update({where:{id:order.id},data:{status:"REFUNDED",qrPayload:null,qrImage:null}});
  return;
 }
 if(["PENDING","OVERDUE","AWAITING_RISK_ANALYSIS"].includes(payment.status)){
  if(!previous)await tx.asaasPayment.create({data:{id:payment.id,orderId:order.id,amountCents:order.amountCents,status:"PENDING"}});
  await writeVerifiedInvoice(tx,{...invoiceData,status:"PENDING"});return;
 }
 if(["DELETED","CANCELED"].includes(payment.status)&&(!previous||previous.status==="PENDING")){
  await tx.asaasPayment.upsert({where:{id:payment.id},create:{id:payment.id,orderId:order.id,amountCents:order.amountCents,status:"CANCELED"},update:{status:"CANCELED"}});
  await writeVerifiedInvoice(tx,{...invoiceData,status:"CANCELED"});
  if(!order.recurring)await tx.asaasOrder.update({where:{id:order.id},data:{status:"CANCELED",qrPayload:null,qrImage:null}});
  return;
 }
 if(["CHARGEBACK_REQUESTED","CHARGEBACK_DISPUTE","PARTIALLY_REFUNDED","REFUND_REQUESTED","REFUND_IN_PROGRESS"].includes(payment.status)){
  await tx.asaasOrder.update({where:{id:order.id},data:{status:"REVIEW"}});return;
 }
}
async function updateRecurrence(tx,event){
 const subscription=event.subscription,authorization=event.authorization;
 if(subscription&&id(subscription.id)){
  const choices=[{providerSubscriptionId:subscription.id}];if(id(subscription.externalReference))choices.push({id:subscription.externalReference});if(id(subscription.checkoutSession))choices.push({providerCheckoutId:subscription.checkoutSession});
  if(id(subscription.customer))choices.push({customerId:subscription.customer,paymentMethod:"pix_automatic"});
  const orders=await tx.asaasOrder.findMany({where:{OR:choices},take:3});
  const row=orders.length===1?orders[0]:null;
  if(row?.recurring&&id(subscription.customer)&&(row.customerId===subscription.customer||row.paymentMethod==="card"&&!row.customerId&&(subscription.checkoutSession===row.providerCheckoutId&&row.providerCheckoutId||subscription.externalReference===row.id))){
   const status=event.event==="SUBSCRIPTION_DELETED"||["INACTIVE","EXPIRED"].includes(subscription.status)?"CANCELED":subscription.status==="ACTIVE"&&row.paymentMethod==="card"?"ACTIVE":row.recurrenceStatus;
   await tx.asaasOrder.update({where:{id:row.id},data:{providerSubscriptionId:subscription.id,recurrenceStatus:row.recurrenceStatus==="CANCELED"?"CANCELED":status}});
  }
 }else if(authorization&&id(authorization.id)){
  const choices=[{providerAuthorizationId:authorization.id}];if(id(authorization.contractId))choices.push({id:authorization.contractId});
  const orders=await tx.asaasOrder.findMany({where:{OR:choices},take:3}),row=orders.length===1?orders[0]:null;
  if(row?.paymentMethod==="pix_automatic"&&row.customerId===authorization.customerId){
   const status={CREATED:"PENDING",ACTIVE:"ACTIVE",CANCELLED:"CANCELED",REFUSED:"REFUSED",EXPIRED:"EXPIRED"}[authorization.status];
   if(status)await tx.asaasOrder.update({where:{id:row.id},data:{providerAuthorizationId:authorization.id,...(id(authorization.subscriptionId)?{providerSubscriptionId:authorization.subscriptionId}:{}),recurrenceStatus:row.recurrenceStatus==="CANCELED"?"CANCELED":status,...(["CREATING","OPEN"].includes(row.status)&&["CANCELED","EXPIRED"].includes(status)?{status,qrPayload:null,qrImage:null}:{})}});
  }
 }else if(event.checkout&&id(event.checkout.id)){
  const row=await tx.asaasOrder.findUnique({where:{providerCheckoutId:event.checkout.id}});
  if(row&&["CREATING","OPEN","REVIEW"].includes(row.status)&&["CHECKOUT_CANCELED","CHECKOUT_EXPIRED"].includes(event.event)){
   const status=event.event==="CHECKOUT_CANCELED"?"CANCELED":"EXPIRED";
   await tx.asaasOrder.update({where:{id:row.id},data:{status,...(row.recurring?{recurrenceStatus:status}:{})}});
  }
 }
}
// An automatic Pix mandate canceled at the payer's bank must not leave a
// conventional monthly subscription running. Validate the provider state and
// customer linkage before deleting only the associated future subscription.
async function cancelBankPixRecurrence(db,event,api,env){
 if(event.event!=="PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED"||!id(event.authorization?.id))return event;
 const authorizationId=event.authorization.id;
 const rows=await db.asaasOrder.findMany({where:{providerAuthorizationId:authorizationId,paymentMethod:"pix_automatic"},take:2});
 if(!rows.length)return event;
 if(rows.length!==1||!allowlisted(rows[0].accountId,env))throw fail("Autorização fora da homologação.",409);
 const row=rows[0],provider=api||client(env);
 const authorization=await provider.get("/pix/automatic/authorizations/"+authorizationId);
 if(authorization.id!==authorizationId||authorization.customerId!==row.customerId||authorization.status!=="CANCELLED")throw fail("Cancelamento Pix ainda não confirmado.",409);
 await cancelPixSubscription(provider,row,authorization.subscriptionId||row.providerSubscriptionId);
 return {...event,authorization:{id:authorizationId,customerId:authorization.customerId,subscriptionId:authorization.subscriptionId||row.providerSubscriptionId,status:"CANCELLED",contractId:authorization.contractId}};
}
const QUEUE="queued:";
async function webhook(db,event,{api=undefined,env=process.env,now=new Date(),queued=false}={}){
 if(!eventId(event?.id)||typeof event.event!=="string"||event.event.length>160)throw fail("Evento inválido.");
 const initial=await db.asaasWebhookEvent.findUnique({where:{id:event.id}});
 if(initial&&(!queued||!initial.event.startsWith(QUEUE)))return {ok:true,duplicate:true};
 event=await cancelBankPixRecurrence(db,event,api,env);
 let payment=null;
 if(financialEvents.has(event.event)){
  if(!id(event.payment?.id))throw fail("Pagamento sem referência.",400);
  api=api||client(env);
  try{payment=await api.get("/payments/"+event.payment.id);}
  catch(error){if(event.event==="PAYMENT_DELETED"&&error.providerStatus===404)payment={...event.payment,status:"DELETED"};else throw error;}
  if(payment.id!==event.payment.id)throw fail("Referência financeira inválida.",409);
 }
 for(let n=0;n<3;n++){
  try{return await db.$transaction(async tx=>{
   const prior=await tx.asaasWebhookEvent.findUnique({where:{id:event.id}});
   if(prior&&(!queued||!prior.event.startsWith(QUEUE)))return {ok:true,duplicate:true};
   if(payment){
    // The Asaas GET above is authoritative; the webhook body alone never
    // changes entitlement. Institutional and personal payments are disjoint.
    const institutionHandled=tx.institutionBoleto?await require("./InstitutionBoletoService").applyVerifiedInstitutionBoleto(tx,payment,{env,now,eventType:event.event}):false;
    if(!institutionHandled){
     const order=await locatePayment(tx,payment);
     if(order)await applyPayment(tx,order,(order.installmentCount??1)>1?await verifiedInstallment(order,api):payment,now,env);
     else if(id(payment.externalReference)&&/^[a-f0-9]{32}$/.test(payment.externalReference))throw fail("Pedido ainda não conciliado.",503);
    }
    // Events from unrelated sandbox integrations do not affect Vestibule.
   }else await updateRecurrence(tx,event);
   if(prior)await tx.asaasWebhookEvent.update({where:{id:event.id},data:{event:event.event,processedAt:new Date()}});
   else await tx.asaasWebhookEvent.create({data:{id:event.id,event:event.event}});
   return {ok:true};
  },{isolationLevel:"Serializable",timeout:15000});}catch(e){if(["P2002","P2034"].includes(e.code)&&n<2)continue;throw e;}
 }
}
const fields=(v,keys)=>Object.fromEntries(keys.filter(k=>typeof v?.[k]==="string"&&v[k].length<=240||typeof v?.[k]==="number"&&Number.isFinite(v[k])).map(k=>[k,v[k]]));
function sanitizeEvent(event){
 if(!eventId(event?.id)||typeof event.event!=="string"||!/^[A-Z_]{1,160}$/.test(event.event))throw fail("Evento inválido.");
 const result={id:event.id,event:event.event};
 if(event.payment)result.payment=fields(event.payment,["id","customer","subscription","checkoutSession","externalReference","billingType","value","status","installment","installmentNumber"]);
 if(event.subscription)result.subscription=fields(event.subscription,["id","externalReference","checkoutSession","customer","status"]);
 if(event.authorization)result.authorization=fields(event.authorization,["id","contractId","customerId","subscriptionId","status"]);
 if(event.checkout)result.checkout=fields(event.checkout,["id","status"]);
 return result;
}
async function enqueueWebhook(db,event){
 const clean=sanitizeEvent(event);
 try{await db.asaasWebhookEvent.create({data:{id:clean.id,event:QUEUE+JSON.stringify(clean)}});}
 catch(e){if(e.code!=="P2002")throw e;}
 return {ok:true};
}
let working=false;
async function drainWebhookQueue(db,options={}){
 if(working)return;
 working=true;
 try{
  const rows=await db.asaasWebhookEvent.findMany({where:{event:{startsWith:QUEUE}},take:30,orderBy:{processedAt:"asc"}});
  for(const row of rows){
   try{await webhook(db,JSON.parse(row.event.slice(QUEUE.length)),{...options,queued:true});}
   catch(error){
    console.error("Conciliação Asaas sandbox pendente:",error.code||error.status||error.name);
    // Retain the event and retry on a future pass, but move this attempt
    // behind unprocessed work so a permanent mismatch cannot starve payments.
    try{await db.asaasWebhookEvent.updateMany({where:{id:row.id,event:row.event},data:{processedAt:new Date()}});}
    catch(rotationError){console.error("Fila Asaas sandbox pendente:",rotationError.code||rotationError.name);}
   }
  }
 }finally{working=false;}
}
async function reconcileOrder(db,user,orderId,{env=process.env,api=undefined,now=new Date()}={}){
 userAllowed(user,env);
 const order=await db.asaasOrder.findFirst({where:{id:orderId,accountId:user.id}});
 if(!order)throw fail("Pedido não encontrado.",404);
 api=api||client(env);
 let payments=[];
 if((order.installmentCount??1)>1){payments=[await verifiedInstallment(order,api)];}else if(id(order.providerPaymentId)){
  const payment=await api.get("/payments/"+order.providerPaymentId);
  if(payment.id!==order.providerPaymentId)throw fail("Referência financeira inválida.",409);
  payments=[payment];
 }else if(id(order.providerCheckoutId)){
  const list=await api.get("/payments?checkoutSession="+order.providerCheckoutId+"&limit=20");
  payments=Array.isArray(list.data)?list.data:[];
 }else if(id(order.providerSubscriptionId)){
  const list=await api.get("/payments?subscription="+order.providerSubscriptionId+"&limit=20");
  payments=Array.isArray(list.data)?list.data:[];
 }else throw fail("Pedido ainda não possui uma referência conciliável.",409);
 for(const payment of payments){
  if(!matchOrder(order,payment))throw fail("Pagamento não corresponde ao pedido.",409);
  for(let n=0;n<3;n++){
   try{await db.$transaction(async tx=>{
    const latest=await tx.asaasOrder.findFirst({where:{id:orderId,accountId:user.id}});
    if(!latest)throw fail("Pedido não encontrado.",404);
    await applyPayment(tx,latest,payment,now,env);
   },{isolationLevel:"Serializable"});break;}
   catch(error){if(!["P2002","P2034"].includes(error.code)||n===2)throw error;}
  }
 }
 const result=await require("./AsaasOrderService").lookupOrder(db,user,orderId,env);
 return {...result,reconciled:true};
}
module.exports={webhook,enqueueWebhook,drainWebhookQueue,sanitizeEvent,reconcileOrder,applyPayment,matchOrder,locatePayment,verifiedInstallment};