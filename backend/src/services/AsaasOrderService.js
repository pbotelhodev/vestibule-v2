const {randomBytes,createHash}=require("node:crypto");
const {client,config,allowlisted,fail}=require("./AsaasClient");
const {checkoutQuote,resolveCheckoutAttribution}=require("./CheckoutQuoteService");
const {effectivePlan}=require("./subscriptionPeriod");
const {resolveUpgradeCredit}=require("./UpgradeCreditService");
const billingDocs=require("./StudentBillingDocumentService");
const savedCards=require("./SavedPaymentCardService");
const cardVerification=require("./SavedCardVerificationService");
const plans={pro:2490,premium:4490};
// Consent applies to this exact Premium term, not to future purchases/renewals.
const premiumTermFingerprint=student=>createHash("sha256").update(JSON.stringify([student.id,student.planActive,student.planStartedAt?new Date(student.planStartedAt).toISOString():null,student.planExpiresAt?new Date(student.planExpiresAt).toISOString():null,student.planPaidCents??null])).digest("hex");
const safeId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,160}$/.test(v);
const currentDate=now=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
const addMonths=(date,n)=>{const d=new Date(date),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d;};
function validDocument(v){
 const digits=String(v??"").replace(/\D/g,"");if(![11,14].includes(digits.length)||/^(\d)\1+$/.test(digits))return null;
 const check=(part,weights)=>{const sum=part.split("").reduce((n,c,i)=>n+Number(c)*weights[i],0);return sum%11<2?0:11-sum%11;};
 const weights=digits.length===11?[10,9,8,7,6,5,4,3,2]:[5,4,3,2,9,8,7,6,5,4,3,2];
 const first=check(digits.slice(0,-2),weights),second=check(digits.slice(0,-1),digits.length===11?[11,...weights]:[6,...weights]);
 return first===Number(digits.at(-2))&&second===Number(digits.at(-1))?digits:null;
}
// Only published fictitious Asaas cards are accepted; no real-card path.
const testCards=new Set(["4539656048392220","5263837253278275","4444444444444444","5184019740373151","4916561358240741"]);
function normalizeSandboxCard(card,method){
 if(method!=="card"||!card||typeof card!=="object"||Array.isArray(card)||Object.keys(card).some(k=>!["number","expiryMonth","expiryYear","ccv"].includes(k)))throw fail("Cartão de teste inválido.");
 const number=String(card.number||"").replace(/\D/g,""),expiryMonth=String(card.expiryMonth||""),expiryYear=String(card.expiryYear||""),ccv=String(card.ccv||"");
 if(!testCards.has(number)||!/^(0[1-9]|1[0-2])$/.test(expiryMonth)||!/^20\d{2}$/.test(expiryYear)||!/^[0-9]{3}$/.test(ccv))throw fail("Use um cartão fictício listado para homologação.");
 if(new Date(Number(expiryYear),Number(expiryMonth),1)<=new Date())throw fail("Informe uma validade futura.");
 return {number,expiryMonth,expiryYear,ccv};
}
function normalize(body){
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["product","plan","billing","paymentMethod","code","idempotencyKey","cpfCnpj","payerName","consentRecurring","sandboxCard","installmentCount","expectedAmountCents","savedCardId","saveCard","replacePremium"].includes(k)))throw fail("Dados inválidos.");
 const {billing,paymentMethod,idempotencyKey}=body;
 const product=body.product??"subscription";
 if(!["subscription","attempt"].includes(product))throw fail("Produto inválido.");
 const attempt=product==="attempt",plan=attempt?"free":body.plan;
 if(attempt&&(body.plan!=null&&body.plan!=="free"||billing!=="one_time"||body.code||body.consentRecurring===true||body.replacePremium===true||body.expectedAmountCents!==500))throw fail("Tentativa avulsa: R$ 5,00, pagamento único, sem cupom ou recorrência.");
 const replacePremium=body.replacePremium??false;
 if(typeof replacePremium!=="boolean"||replacePremium&&plan!=="pro")throw fail("Confirmação de troca de plano inválida.");
 const expectedAmountCents=body.expectedAmountCents??null;
 if(expectedAmountCents!==null&&(!Number.isSafeInteger(expectedAmountCents)||expectedAmountCents<=0||expectedAmountCents>44900))throw fail("Valor informado inválido.");
 const savedCardId=body.savedCardId??null,saveCard=body.saveCard??false;
 if(typeof saveCard!=="boolean"||savedCardId!==null&&(!safeId(savedCardId)||paymentMethod!=="card"||body.sandboxCard!=null)||saveCard&&(paymentMethod!=="card"||savedCardId!==null||!body.sandboxCard))throw fail("Selecione um cartão válido.");
 const installmentCount=body.installmentCount??1;
 if(!Number.isInteger(installmentCount)||installmentCount<1||installmentCount>10||installmentCount>1&&(billing!=="annual"||paymentMethod!=="card"||!body.sandboxCard&&!savedCardId))throw fail("Parcelamento disponível apenas no cartão anual, de 1 a 10 vezes.");
 if((attempt?billing!=="one_time":!Object.hasOwn(plans,plan)||!["monthly","annual"].includes(billing))||!(billing==="monthly"?["card","pix","pix_automatic"]:["card","pix"]).includes(paymentMethod)||!safeId(idempotencyKey)||idempotencyKey.length<16)throw fail("Plano, pagamento ou referência inválidos.");
 if(billing==="monthly"&&paymentMethod!=="pix"&&body.consentRecurring!==true)throw fail("Confirme sua autorização para os pagamentos mensais.");
 if(paymentMethod==="card"&&body.sandboxCard==null&&!savedCardId)throw fail("Informe apenas um cartão fictício autorizado para a simulação.");
 let cpfCnpj=null,payerName=null;
 {
  if(typeof body.cpfCnpj!=="string"||!/^[\d.\/-\s]+$/.test(body.cpfCnpj))throw fail("Informe CPF ou CNPJ válido.");
  cpfCnpj=validDocument(body.cpfCnpj);payerName=typeof body.payerName==="string"?body.payerName.trim().replace(/\s+/g," "):"";
  if(!cpfCnpj||payerName.length<3||payerName.length>150||/[<>\p{Cc}]/u.test(payerName))throw fail("Informe o nome e CPF/CNPJ válidos do pagador.");
 }
 const sandboxCard=body.sandboxCard==null?null:normalizeSandboxCard(body.sandboxCard,paymentMethod);
 if((sandboxCard||savedCardId)&&cpfCnpj?.length!==11)throw fail("Informe um CPF válido.");
 const code=typeof body.code==="string"?body.code.trim().toUpperCase():null;
 return {product,plan,billing,paymentMethod,idempotencyKey,cpfCnpj,payerName,code,sandboxCard,installmentCount,expectedAmountCents,savedCardId,saveCard,replacePremium};
}
function userAllowed(user,env){
 if(user?.accountScope!=="PERSONAL"||user.role!=="STUDENT"||user.status!=="ACTIVE"||!allowlisted(user.id,env))throw fail("O pagamento está indisponível para esta conta.",403);
}
const orderPublic=row=>({id:row.id,status:row.status,product:row.billing==="one_time"?"attempt":"subscription",plan:row.plan.toLowerCase(),billing:row.billing,paymentMethod:row.paymentMethod,amountCents:row.amountCents,installmentCount:row.installmentCount??1,recurring:row.recurring,recurrenceStatus:row.recurrenceStatus??null,hostedUrl:null,legacyHosted:row.paymentMethod==="card"&&row.status==="OPEN"&&Boolean(row.hostedUrl),qr:row.status==="OPEN"&&row.qrPayload?{payload:row.qrPayload,encodedImage:row.qrImage??null,expirationDate:row.qrExpiresAt??null}:null,createdAt:row.createdAt});
async function price(db,input,student,now){
 if(input.product==="attempt"){if(effectivePlan(student,now)!=="free")throw fail("A tentativa avulsa é exclusiva do plano Free.",409);return {amountCents:500,listCents:500,creditCents:0,sellerId:null,promoCode:null};}
 const quote=await checkoutQuote(db,input,student),attribution=await resolveCheckoutAttribution(db,input,student.id);
 const listCents=plans[input.plan]*(input.billing==="annual"?10:1);
 const discounted=quote?.discountedTotalCents??listCents;
 const annualUpgrade=input.plan==="premium"&&input.billing==="annual"&&effectivePlan(student,now)==="pro";
 const confirmedCredit=annualUpgrade?await resolveUpgradeCredit(db,student,now):0;
 if(annualUpgrade&&confirmedCredit===null)throw fail("O saldo do período Pro pago precisa ser validado antes da cobrança.",409);
 const creditCents=Math.min(discounted,confirmedCredit??0);
 const amountCents=discounted-creditCents;
 // Zero payment must never activate an entitlement through a fake settlement.
 if(amountCents<=0)throw fail("Crédito integral: solicite a revisão do upgrade ao suporte.",409);
 return {amountCents,listCents,creditCents,sellerId:attribution?.sellerId??null,promoCode:attribution?.promoCode??null};
}
const qrFields=q=>({qrPayload:typeof q?.payload==="string"?q.payload:null,qrImage:typeof q?.encodedImage==="string"?q.encodedImage:null,qrExpiresAt:typeof q?.expirationDate==="string"?q.expirationDate:null});
const providerId=value=>{if(!safeId(value))throw fail("Referência do Asaas inválida.",502);return value;};
async function createOrder(db,user,body,{env=process.env,api=undefined,now=new Date(),sessionId=null}={}){
 userAllowed(user,env);
 const cfg=config(user.id,env);
 if(!cfg.enabled)throw fail("Pagamento indisponível no sandbox.",503);
 if(!body||typeof body!=="object"||Array.isArray(body))throw fail("Dados inválidos.");
 const {useSavedCpf=false,saveBillingCpf=false,savedCardVerification,...raw}=body;
 if(typeof useSavedCpf!=="boolean"||typeof saveBillingCpf!=="boolean"||useSavedCpf&&saveBillingCpf)throw fail("Preferência de CPF inválida.");
 if(useSavedCpf){if(raw.cpfCnpj)throw fail("Selecione somente um CPF.");raw.cpfCnpj=await billingDocs.getForPayment(db,user,env);}
 const input=normalize(raw);
 if(input.saveCard&&!savedCards.available(user,env))throw fail("Não é possível salvar o cartão no momento.",503);
 if(savedCardVerification!==undefined&&!input.savedCardId)throw fail("Verificação de cartão inválida.");
 if(input.cpfCnpj&&input.cpfCnpj.length!==11)throw fail("Informe um CPF válido.");
 // Sandbox provider always receives the approved sample document, never the account CPF.
 const providerCpf="24971563792";
 if(!cfg.enabled||input.paymentMethod==="pix_automatic"&&!cfg.pixAutomatic)throw fail("Forma de pagamento indisponível no sandbox.",503);
 api=api||client(env);
 // Hash normalized non-PII order parameters; CPF/CNPJ never persists in our DB.
 const hash=createHash("sha256").update(JSON.stringify([input.plan,input.billing,input.paymentMethod,input.code,...(input.installmentCount>1?[input.installmentCount]:[]),...(input.savedCardId?[input.savedCardId]:[]),...(input.saveCard?["save-card"]:[]),...(input.replacePremium?["replace-premium"]:[])])).digest("hex");
 let order,storedCard=null;
 try{order=await db.$transaction(async tx=>{
  const previous=await tx.asaasOrder.findUnique({where:{accountId_requestKey:{accountId:user.id,requestKey:input.idempotencyKey}}});
  if(previous){if(previous.requestHash!==hash)throw fail("Esta referência já foi usada para outro pedido.",409);return {...previous,existing:true};}
  const active=await tx.asaasOrder.findFirst({where:{accountId:user.id,...(input.product==="attempt"?{billing:"one_time",status:{in:["CREATING","OPEN","REVIEW"]}}:{billing:{not:"one_time"},OR:[{status:{in:["CREATING","OPEN","REVIEW"]}},{recurring:true,recurrenceStatus:{in:["PENDING","ACTIVE"]}}]})},select:{id:true}});
  if(active)throw fail("Já existe um pedido ou recorrência. Consulte ou cancele antes de criar outro.",409);
  const student=await tx.student.findUnique({where:{id:user.id}});userAllowed(student,env);

  const replacingPremium=input.plan==="pro"&&effectivePlan(student,now)==="premium";
  if(replacingPremium&&!input.replacePremium)throw fail("Confirme que deseja substituir o Premium vigente pelo Pro.",409);
  const cost=await price(tx,input,student,now);
  // Respect the price that the student reviewed; a late coupon or upgrade-credit change requires reconfirmation.
  if(input.expectedAmountCents!==null&&input.expectedAmountCents!==cost.amountCents)throw fail("O valor da assinatura foi atualizado. Volte e confira o total antes de tentar novamente.",409);
  if(input.savedCardId){storedCard=await savedCards.getForPayment(tx,student,input.savedCardId,env);await cardVerification.verify(tx,student,sessionId,input.savedCardId,savedCardVerification,env,now);}
  if(saveBillingCpf){if(!input.cpfCnpj||input.cpfCnpj.length!==11)throw fail("Apenas CPF pode ser salvo.");await billingDocs.saveOwn(tx,user,{cpf:input.cpfCnpj,consent:true},env);}
  return tx.asaasOrder.create({data:{id:randomBytes(16).toString("hex"),accountId:user.id,requestKey:input.idempotencyKey,requestHash:hash,plan:input.plan.toUpperCase(),billing:input.billing,paymentMethod:input.paymentMethod,installmentCount:input.installmentCount,...cost,...(replacingPremium?{premiumReplacementTerm:premiumTermFingerprint(student)}:{}),recurring:input.billing==="monthly"&&input.paymentMethod!=="pix",recurrenceStatus:input.billing==="monthly"&&input.paymentMethod!=="pix"?"PENDING":null}});
 },{isolationLevel:"Serializable"});}catch(e){if(["P2002","P2034"].includes(e.code))throw fail("Pedido em processamento. Consulte o status.",409);throw e;}
 if(order.existing)return orderPublic(order);
 let patch={status:"OPEN"},paymentAttempted=false;
 try{
  // Every sandbox payment uses a dedicated fictitious customer with notifications disabled.
  const customerId=storedCard?providerId(storedCard.customerId):providerId((await api.post("/customers",{name:"Vestibule Sandbox QA",cpfCnpj:providerCpf,notificationDisabled:true,externalReference:order.id})).id);
  await db.asaasOrder.update({where:{id:order.id},data:{customerId}});
  const value=order.amountCents/100,description=order.billing==="one_time"?"Vestibule - tentativa avulsa":"Vestibule "+order.plan;
  if(input.paymentMethod==="card"&&(input.sandboxCard||storedCard)){
   // Official sandbox sample data only; never send real card or identity data.
   const customerCard={holderName:"Vestibule Sandbox QA",...input.sandboxCard};
   const holderInfo={name:"Vestibule Sandbox QA",email:"vestibule-qa@example.invalid",cpfCnpj:providerCpf,postalCode:"89223005",addressNumber:"277",phone:"4738010919",mobilePhone:"47998781877"};
   let cardData=storedCard?{creditCardToken:storedCard.token}:{creditCard:customerCard,creditCardHolderInfo:holderInfo};
   if(input.saveCard){const tokenized=await api.post("/creditCard/tokenizeCreditCard",{customer:customerId,...cardData,remoteIp:"203.0.113.10"});await savedCards.savePending(db,user,order,customerId,tokenized.creditCardToken,input.sandboxCard.number,env);cardData={creditCardToken:tokenized.creditCardToken};}
   const common={customer:customerId,billingType:"CREDIT_CARD",value,description,externalReference:order.id,...cardData,remoteIp:"203.0.113.10"};
   paymentAttempted=true;
   if(order.recurring){
    const sub=await api.post("/subscriptions",{...common,cycle:"MONTHLY",nextDueDate:currentDate(now)});
    const providerSubscriptionId=providerId(sub.id);
    await db.asaasOrder.update({where:{id:order.id},data:{providerSubscriptionId}});
    patch={...patch,providerSubscriptionId,recurrenceStatus:sub.status==="ACTIVE"?"ACTIVE":"PENDING"};
   }else{
    const {value:totalValue,...cardData}=common;
    const payment=await api.post("/payments",{...cardData,...(input.installmentCount>1?{installmentCount:input.installmentCount,totalValue}:{value:totalValue}),dueDate:currentDate(now)});
    const providerPaymentId=providerId(payment.id);
    const providerInstallmentId=input.installmentCount>1?providerId(payment.installment):null;
    await db.asaasOrder.update({where:{id:order.id},data:{providerPaymentId,...(providerInstallmentId?{providerInstallmentId}:{})}});
    patch={...patch,providerPaymentId,...(providerInstallmentId?{providerInstallmentId}:{})};
   }
  }else if(input.paymentMethod==="pix"){
   const payment=await api.post("/payments",{customer:customerId,billingType:"PIX",value,dueDate:currentDate(now),description,externalReference:order.id});
   const providerPaymentId=providerId(payment.id);await db.asaasOrder.update({where:{id:order.id},data:{providerPaymentId}});
   const qr=await api.get("/payments/"+providerPaymentId+"/pixQrCode");
   patch={...patch,providerPaymentId,...qrFields(qr)};
  }else{
   // Only after the account is confirmed eligible. This is Jornada 3,
   // immediate QR payment + explicit authorization for monthly subscription.
   const authorization=await api.post("/pix/automatic/authorizations",{frequency:"MONTHLY",contractId:order.id,startDate:currentDate(now),description,customerId,value,paymentCreationMode:"SUBSCRIPTION",retryPolicy:"NOT_ALLOWED",immediateQrCode:{originalValue:value,expirationSeconds:3600,description}});
   const providerAuthorizationId=providerId(authorization.id);
   patch={...patch,providerAuthorizationId,...qrFields({...authorization.immediateQrCode,payload:authorization.payload??authorization.immediateQrCode?.payload,encodedImage:authorization.encodedImage??authorization.immediateQrCode?.encodedImage}),...(safeId(authorization.subscriptionId)?{providerSubscriptionId:authorization.subscriptionId}:{}),...(safeId(authorization.immediateQrCode?.paymentId)?{providerPaymentId:authorization.immediateQrCode.paymentId}:{})};
   await db.asaasOrder.update({where:{id:order.id},data:{providerAuthorizationId,...(patch.providerPaymentId?{providerPaymentId:patch.providerPaymentId}:{})}});
  }
  if(!patch.qrPayload&&!((input.sandboxCard||storedCard)&&(patch.providerPaymentId||patch.providerSubscriptionId)))throw fail("O Asaas não retornou um meio de pagamento utilizável.",502);
  await db.asaasOrder.updateMany({where:{id:order.id,status:"CREATING"},data:patch});
  return orderPublic(await db.asaasOrder.findUnique({where:{id:order.id}}));
 }catch(error){
  // A remote write may have succeeded even if a subsequent response was lost.
  // Never retry automatically or generate a second charge.
  const existing=await db.asaasOrder.findUnique({where:{id:order.id}});
  const definitive=input.saveCard&&!paymentAttempted||error.providerStatus>=400&&error.providerStatus<500&&!existing?.providerPaymentId&&!existing?.providerInstallmentId&&!existing?.providerCheckoutId&&!existing?.providerSubscriptionId&&!existing?.providerAuthorizationId;
  await db.asaasOrder.updateMany({where:{id:order.id,status:"CREATING"},data:{status:definitive?"FAILED":"REVIEW",...(definitive&&order.recurring?{recurrenceStatus:"CANCELED"}:{})}});throw error;
 }
}
async function listOrders(db,user,env=process.env){userAllowed(user,env);return {items:(await db.asaasOrder.findMany({where:{accountId:user.id},orderBy:{createdAt:"desc"},take:30})).map(orderPublic)};}
async function lookupOrder(db,user,id,env=process.env){userAllowed(user,env);const row=await db.asaasOrder.findFirst({where:{id,accountId:user.id}});if(!row)throw fail("Pedido não encontrado.",404);return orderPublic(row);}
async function cancelPixSubscription(api,order,subscriptionId){
 if(!subscriptionId)return;
 const sid=providerId(subscriptionId);
 if(order.providerSubscriptionId&&order.providerSubscriptionId!==sid)throw fail("Assinatura Pix divergente.",409);
 let subscription;
 try{subscription=await api.get("/subscriptions/"+sid);}catch(e){if(e.providerStatus===404)return;throw e;}
 if(subscription?.id!==sid||subscription.customer!==order.customerId)throw fail("Assinatura Pix não corresponde ao cliente.",409);
 if(subscription.deleted===true)return;
 try{await api.delete("/subscriptions/"+sid);}catch(e){if(e.providerStatus!==404)throw e;}
}
async function cancelOrder(db,user,id,{env=process.env,api=undefined}={}){
 userAllowed(user,env);api=api||client(env);
 const row=await db.asaasOrder.findFirst({where:{id,accountId:user.id}});
 if(!row)throw fail("Pedido não encontrado.",404);
 if(row.recurrenceStatus==="CANCELED"||row.status==="CANCELED")return orderPublic(row);
 if(row.providerAuthorizationId&&row.recurring){const authorization=await api.delete("/pix/automatic/authorizations/"+providerId(row.providerAuthorizationId));await cancelPixSubscription(api,row,authorization?.subscriptionId||row.providerSubscriptionId);}
 else if(row.providerSubscriptionId&&row.recurring)await api.delete("/subscriptions/"+providerId(row.providerSubscriptionId));
 else if(row.providerCheckoutId&&["OPEN","REVIEW"].includes(row.status))await api.post("/checkouts/"+providerId(row.providerCheckoutId)+"/cancel",{});
 else if(row.providerInstallmentId&&["OPEN","REVIEW"].includes(row.status))await api.delete("/installments/"+providerId(row.providerInstallmentId));
 else if(row.providerPaymentId&&["OPEN","REVIEW"].includes(row.status))await api.delete("/payments/"+providerId(row.providerPaymentId));
 else throw fail("Este pedido precisa ser conciliado antes do cancelamento. Fale com o suporte.",409);
 // Cancellation can race a payment webhook. Re-read and serialize the local update, preserving
 // financial confirmation or an already-recorded refund and only canceling the future recurrence.
 for(let n=0;n<3;n++){
  try{return await db.$transaction(async tx=>{
   const latest=await tx.asaasOrder.findFirst({where:{id,accountId:user.id}});
   if(!latest)throw fail("Pedido não encontrado.",404);
   const financialTerminal=["CONFIRMED","REFUNDED"].includes(latest.status);
   const patch={...(financialTerminal?{}:{status:"CANCELED",qrPayload:null,qrImage:null}),...(latest.recurring?{recurrenceStatus:"CANCELED"}:{})};
   if(!Object.keys(patch).length)return orderPublic(latest);
   return orderPublic(await tx.asaasOrder.update({where:{id},data:patch}));
  },{isolationLevel:"Serializable"});}catch(e){if(e.code!=="P2034"||n===2)throw e;}
 }
}
module.exports={premiumTermFingerprint,normalize,price,createOrder,listOrders,lookupOrder,cancelOrder,orderPublic,addMonths,userAllowed,cancelPixSubscription};