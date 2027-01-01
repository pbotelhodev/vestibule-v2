const {createHash}=require("node:crypto");
const {hasStaffRole}=require("./staffRoles");
const {client,config,fail}=require("./AsaasClient");
const {matchOrder,verifiedInstallment,applyPayment}=require("./AsaasWebhookService");
const {cancelPixSubscription}=require("./AsaasOrderService");

const prefix="asaas-sandbox:";
const safeId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
const lockId=id=>"gateway-refund-"+createHash("sha256").update(id).digest("hex");
const processing=new Set(["REFUND_REQUESTED","REFUND_IN_PROGRESS"]);
const review=new Set(["PARTIALLY_REFUNDED","CHARGEBACK_REQUESTED","CHARGEBACK_DISPUTE"]);
const refundStates=payment=>Array.isArray(payment?.refunds)?payment.refunds.map(r=>r?.status).filter(Boolean):[];
const awaitsAuthorization=payment=>refundStates(payment).includes("AWAITING_CRITICAL_ACTION_AUTHORIZATION");
const isRefundProcessing=payment=>processing.has(payment.status)||refundStates(payment).some(s=>["AWAITING_CRITICAL_ACTION_AUTHORIZATION","PENDING","IN_PROGRESS"].includes(s));
// An existing provider refund (even initiated outside Vestibule) cannot be sent again. Unknown statuses require manual review.
const needsRefundReview=payment=>review.has(payment.status)||refundStates(payment).some(s=>!["CANCELED","CANCELLED","FAILED","AWAITING_CRITICAL_ACTION_AUTHORIZATION","PENDING","IN_PROGRESS"].includes(s));
function admin(staff){if(!staff?.active||staff.removedAt||!staff.studentId||!hasStaffRole(staff,"ADMIN"))throw fail("Acesso não autorizado.",403);}
async function serial(db,fn){
 for(let n=0;n<4;n++)try{return await db.$transaction(fn,{isolationLevel:"Serializable"});}catch(e){if(e.code!=="P2034"||n===3)throw e;}
}
async function context(db,id,env){
 if(!safeId(id))throw fail("Cobrança inválida.");
 const invoice=await db.billingInvoice.findUnique({where:{id}});
 if(!invoice)throw fail("Cobrança não encontrada.",404);
 if(!invoice.paymentRef?.startsWith(prefix))throw fail("Esta cobrança não pertence ao gateway integrado.",409);
 const paymentId=invoice.paymentRef.slice(prefix.length);
 if(!safeId(paymentId)||!config(invoice.accountId,env).enabled)throw fail("Estorno indisponível para esta conta no ambiente de homologação.",403);
 const record=await db.asaasPayment.findUnique({where:{id:paymentId},include:{order:true}});
 const order=record?.order;
 if(!record||!order||order.accountId!==invoice.accountId||record.amountCents!==invoice.amountCents||order.amountCents!==invoice.amountCents||order.billing!==invoice.billing||order.paymentMethod!==invoice.paymentMethod)throw fail("Cobrança não conciliada com o gateway.",409);
 if(!["CONFIRMED","REFUNDED"].includes(invoice.status)||!invoice.paidAt||!["CONFIRMED","REFUNDED"].includes(record.status))throw fail("Somente cobranças pagas podem ser devolvidas.",409);
 const group=(order.installmentCount??1)>1;
 if(group&&order.providerInstallmentId!==paymentId)throw fail("Parcelamento não conciliado.",409);
 return {invoice,record,order,paymentId,group};
}
async function providerPayment(c,api){
 const p=c.group?await verifiedInstallment(c.order,api):await api.get("/payments/"+c.paymentId);
 if(p?.id!==c.paymentId||!matchOrder(c.order,p))throw fail("Pagamento diverge da cobrança registrada. Nenhum estorno foi enviado.",409);
 return p;
}
async function audit(db,staff,c,action,details={}){
 return db.staffAudit.create({data:{actorStudentId:staff.studentId,action,targetType:"BillingInvoice",targetId:c.invoice.id,details:{reference:c.invoice.paymentRef,amountCents:c.invoice.amountCents,...details}}});
}
async function verifyAndRecord(db,staff,c,payment,env,now){
 if(payment.status==="REFUNDED"){
  await serial(db,async tx=>{
   const latest=await context(tx,c.invoice.id,env);
   if(latest.invoice.status==="REFUNDED"&&latest.record.status==="REFUNDED")return;
   if(!matchOrder(latest.order,payment))throw fail("Pagamento divergente na conciliação.",409);
   await applyPayment(tx,latest.order,payment,now,env);
   const finalInvoice=await tx.billingInvoice.findUnique({where:{id:latest.invoice.id}});
   if(finalInvoice?.status!=="REFUNDED")throw fail("Conciliação local incompleta. Consulte o histórico.",409);
   await audit(tx,staff,latest,"GATEWAY_REFUND_CONFIRMED");
  });
  return {status:"REFUNDED",message:"Devolução integral confirmada pelo gateway."};
 }
 if(awaitsAuthorization(payment))return {status:"PROCESSING",message:"Devolução solicitada. O Asaas aguarda autorização de segurança; confirme no painel do gateway. Não envie novamente."};
 if(isRefundProcessing(payment))return {status:"PROCESSING",message:"Devolução enviada. A confirmação do gateway ainda está pendente."};
 if(needsRefundReview(payment))return {status:"REVIEW",message:"Devolução integral ainda não confirmada: há parcelas em processamento, estorno parcial ou contestação. Consulte o gateway."};
 const initiated=await db.staffAudit.findUnique({where:{id:lockId(c.invoice.id)},select:{id:true}});
 return initiated?{status:"UNCONFIRMED",message:"A solicitação já foi registrada, mas ainda não há confirmação de devolução. Consulte o gateway antes de qualquer nova operação."}:{status:"NOT_REQUESTED",message:"Nenhuma devolução integral confirmada no gateway."};
}
async function checkRefund(db,staff,id,{env=process.env,api,now=new Date()}={}){
 admin(staff);
 const c=await context(db,id,env);
 if(c.invoice.status==="REFUNDED"&&c.record.status==="REFUNDED")return {status:"REFUNDED",message:"Devolução integral já conciliada."};
 api=api||client(env);
 return verifyAndRecord(db,staff,c,await providerPayment(c,api),env,now);
}
// Stop future billing only for the most recent payment of its own recurring
// contract; an old refund must never cancel a newer paid term.
async function cancelRenewal(db,staff,c,payment,api){
 const o=c.order;
 if(!o.recurring||!["ACTIVE","PENDING"].includes(o.recurrenceStatus))return;
 const newer=await db.asaasPayment.findFirst({where:{orderId:o.id,id:{not:c.record.id},status:"CONFIRMED",paidAt:{gte:c.record.paidAt??c.invoice.paidAt}},select:{id:true}});
 if(newer)return;
 if(o.paymentMethod==="pix_automatic"){
  if(!safeId(o.providerAuthorizationId))throw fail("Autorização Pix não conciliada; cancele a recorrência antes de devolver.",409);
  const authorization=await api.get("/pix/automatic/authorizations/"+o.providerAuthorizationId);
  if(authorization?.id!==o.providerAuthorizationId||authorization.customerId!==payment.customer||authorization.customerId!==o.customerId)throw fail("Autorização Pix divergente.",409);
  if(!["CANCELLED","CANCELED","EXPIRED","REFUSED"].includes(authorization.status))await api.delete("/pix/automatic/authorizations/"+o.providerAuthorizationId);
  await cancelPixSubscription(api,o,authorization.subscriptionId||o.providerSubscriptionId);
 }else{
  const sid=o.providerSubscriptionId;
  if(!safeId(sid)||payment.subscription!==sid)throw fail("Assinatura não conciliada; cancele a recorrência antes de devolver.",409);
  let subscription;
  try{subscription=await api.get("/subscriptions/"+sid);}catch(e){if(e.providerStatus!==404)throw e;}
  if(subscription){
   if(subscription.id!==sid||subscription.customer!==payment.customer)throw fail("Assinatura divergente.",409);
   if(!subscription.deleted&&!["INACTIVE","EXPIRED"].includes(subscription.status))await api.delete("/subscriptions/"+sid);
  }
 }
 await db.asaasOrder.update({where:{id:o.id},data:{recurrenceStatus:"CANCELED"}});
 await audit(db,staff,c,"GATEWAY_REFUND_RENEWAL_CANCELED");
}
async function requestRefund(db,staff,id,input,{env=process.env,api,now=new Date()}={}){
 admin(staff);
 const reason=typeof input?.reason==="string"?input.reason.trim():"";
 if(input?.confirmed!==true||reason.length<3||reason.length>300||/[\p{Cc}\p{Cf}]/u.test(reason.replace(/[\r\n\t]/g,""))||!Number.isSafeInteger(input.amountCents)||typeof input.expectedUpdatedAt!=="string"||!Number.isFinite(+new Date(input.expectedUpdatedAt)))throw fail("Confirme a devolução integral, informe o motivo e recarregue a cobrança.");
 const c=await context(db,id,env);
 if(c.invoice.amountCents!==input.amountCents)throw fail("O valor mudou. Atualize a cobrança.",409);
 if(c.invoice.status==="REFUNDED"&&c.record.status==="REFUNDED")return {status:"REFUNDED",message:"Devolução integral já conciliada."};
 if(c.invoice.status==="REFUNDED")return checkRefund(db,staff,id,{env,api,now});
 const existing=await db.staffAudit.findUnique({where:{id:lockId(id)},select:{id:true}});
 if(existing)return checkRefund(db,staff,id,{env,api,now});
 const request=await db.refundRequest.findUnique({where:{invoiceId:id},select:{status:true}});
 if(request&&request.status!=="APPROVED")throw fail("Decida a solicitação em Chamados antes de enviar a devolução.",409);
 if(+c.invoice.updatedAt!==+new Date(input.expectedUpdatedAt))throw fail("Cobrança atualizada. Recarregue antes de devolver.",409);
 api=api||client(env);
 const payment=await providerPayment(c,api);
 if(payment.status==="REFUNDED"||isRefundProcessing(payment)||needsRefundReview(payment))return verifyAndRecord(db,staff,c,payment,env,now);
 if(!(c.order.paymentMethod==="card"?["CONFIRMED","RECEIVED"].includes(payment.status):payment.status==="RECEIVED"))throw fail("O gateway ainda não considera esta cobrança elegível para devolução integral.",409);
 // The unique deterministic audit record is a durable claim: a lost response
 // or concurrent administrator may reconcile, but never send a second refund.
 try{
  await serial(db,async tx=>{
   const latest=await context(tx,id,env);
   if(latest.invoice.status!=="CONFIRMED"||+latest.invoice.updatedAt!==+new Date(input.expectedUpdatedAt))throw fail("Cobrança atualizada. Recarregue antes de devolver.",409);
   const request=await tx.refundRequest.findUnique({where:{invoiceId:id},select:{status:true}});
   if(request&&request.status!=="APPROVED")throw fail("Decida a solicitação em Chamados antes de enviar a devolução.",409);
   await tx.staffAudit.create({data:{id:lockId(id),actorStudentId:staff.studentId,action:"GATEWAY_REFUND_REQUESTED",targetType:"BillingInvoice",targetId:id,details:{reference:latest.invoice.paymentRef,amountCents:latest.invoice.amountCents,reason}}});
  });
 }catch(e){if(e.code==="P2002")return checkRefund(db,staff,id,{env,api,now});throw e;}
 try{
  // Explicit confirmation covers cancellation of the remaining recurrence of
  // this latest purchase. Verify linkage before touching a subscription.
  await cancelRenewal(db,staff,c,payment,api);
 }catch(e){
  await audit(db,staff,c,"GATEWAY_REFUND_NOT_SENT",{reason:"Falha na conciliação ou cancelamento da recorrência."});
  return {status:"UNCONFIRMED",message:"Nenhuma solicitação de devolução foi enviada. Confira a recorrência no gateway antes de continuar."};
 }
 try{
  const current=await providerPayment(c,api);
  if(current.status==="REFUNDED"||isRefundProcessing(current)||needsRefundReview(current))return await verifyAndRecord(db,staff,c,current,env,now);
  if(!(c.order.paymentMethod==="card"?["CONFIRMED","RECEIVED"].includes(current.status):current.status==="RECEIVED"))throw fail("Pagamento deixou de estar elegível.",409);
  // Omitting value is the documented full-refund operation. Never send
  // client-supplied amounts or sensitive free-text to the provider.
  await api.post(c.group?"/installments/"+c.paymentId+"/refund":"/payments/"+c.paymentId+"/refund",{});
  await audit(db,staff,c,"GATEWAY_REFUND_SENT");
 }catch(e){
  await audit(db,staff,c,"GATEWAY_REFUND_UNCERTAIN",{reason:"O gateway não confirmou o envio. Consulte a situação, não repita a operação."});
 }
 try{return await verifyAndRecord(db,staff,c,await providerPayment(c,api),env,now);}
 catch(e){await audit(db,staff,c,"GATEWAY_REFUND_UNCERTAIN",{reason:"Não foi possível conferir a situação final no gateway."});return {status:"UNCONFIRMED",message:"Não foi possível confirmar a devolução. Consulte o gateway; não repita a operação."};}
}
module.exports={checkRefund,requestRefund};
