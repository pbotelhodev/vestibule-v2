const {randomBytes,createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {client,config,allowlisted,fail}=require("./AsaasClient");
const {checkoutQuote,resolveCheckoutAttribution}=require("./CheckoutQuoteService");
const {effectivePlan}=require("./subscriptionPeriod");
const {resolveUpgradeCredit}=require("./UpgradeCreditService");
const billingDocs=require("./StudentBillingDocumentService");
const {writeVerifiedInvoice}=require("./StaffFinanceService");
const {recordConfirmedRedemption}=require("./StaffCommissionService");
const plans={pro:2490,premium:4490};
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
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["plan","billing","paymentMethod","code","idempotencyKey","cpfCnpj","payerName","consentRecurring","sandboxCard","installmentCount"].includes(k)))throw fail("Dados inválidos.");
 const {plan,billing,paymentMethod,idempotencyKey}=body;
 const installmentCount=body.installmentCount??1;
 if(!Number.isInteger(installmentCount)||installmentCount<1||installmentCount>10||installmentCount>1&&(billing!=="annual"||paymentMethod!=="card"||!body.sandboxCard))throw fail("Parcelamento disponível apenas no cartão anual, de 1 a 10 vezes.");
 if(!Object.hasOwn(plans,plan)||!["monthly","annual"].includes(billing)||!(billing==="monthly"?["card","pix","pix_automatic"]:["card","pix"]).includes(paymentMethod)||!safeId(idempotencyKey)||idempotencyKey.length<16)throw fail("Plano, pagamento ou referência inválidos.");
 if(billing==="monthly"&&paymentMethod!=="pix"&&body.consentRecurring!==true)throw fail("Confirme sua autorização para os pagamentos mensais.");
 let cpfCnpj=null,payerName=null;
 if(paymentMethod!=="card"||body.sandboxCard!=null){
  if(typeof body.cpfCnpj!=="string"||!/^[\d.\/-\s]+$/.test(body.cpfCnpj))throw fail("Informe CPF ou CNPJ válido.");
  cpfCnpj=validDocument(body.cpfCnpj);payerName=typeof body.payerName==="string"?body.payerName.trim().replace(/\s+/g," "):"";
  if(!cpfCnpj||payerName.length<3||payerName.length>150||/[<>\p{Cc}]/u.test(payerName))throw fail("Informe o nome e CPF/CNPJ válidos do pagador.");
 }
 const sandboxCard=body.sandboxCard==null?null:normalizeSandboxCard(body.sandboxCard,paymentMethod);
 if(sandboxCard&&cpfCnpj?.length!==11)throw fail("Informe um CPF válido.");
 const code=typeof body.code==="string"?body.code.trim().toUpperCase():null;
 return {plan,billing,paymentMethod,idempotencyKey,cpfCnpj,payerName,code,sandboxCard,installmentCount};
}
function userAllowed(user,env){
 if(user?.accountScope!=="PERSONAL"||user.role!=="STUDENT"||user.status!=="ACTIVE"||!allowlisted(user.id,env))throw fail("Use uma conta de teste autorizada no sandbox.",403);
}
const orderPublic=row=>({id:row.id,status:row.status,plan:row.plan.toLowerCase(),billing:row.billing,paymentMethod:row.paymentMethod,amountCents:row.amountCents,installmentCount:row.installmentCount??1,recurring:row.recurring,recurrenceStatus:row.recurrenceStatus??null,hostedUrl:row.status==="OPEN"?row.hostedUrl??null:null,qr:row.status==="OPEN"&&row.qrPayload?{payload:row.qrPayload,encodedImage:row.qrImage??null,expirationDate:row.qrExpiresAt??null}:null,createdAt:row.createdAt});
async function price(db,input,student,now){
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
function hostedLink(response){
 if(!response?.link)throw fail("Checkout hospedado sem endereço sandbox retornado pelo Asaas.",502);
 let url;try{url=new URL(response.link);}catch{throw fail("Endereço de checkout inválido.",502);}
 // Never redirect a sandbox integration to a production checkout.
 if(url.protocol!=="https:"||!["sandbox.asaas.com","www.sandbox.asaas.com"].includes(url.hostname)||url.username||url.password)throw fail("Checkout retornou um endereço fora do sandbox.",502);
 return url.href;
}
async function createOrder(db,user,body,{env=process.env,api=undefined,now=new Date()}={}){
 userAllowed(user,env);
 const cfg=config(user.id,env);
 if(!cfg.enabled)throw fail("Pagamento indisponível no sandbox.",503);
 if(!body||typeof body!=="object"||Array.isArray(body))throw fail("Dados inválidos.");
 const {useSavedCpf=false,saveBillingCpf=false,...raw}=body;
 if(typeof useSavedCpf!=="boolean"||typeof saveBillingCpf!=="boolean"||useSavedCpf&&saveBillingCpf)throw fail("Preferência de CPF inválida.");
 if(useSavedCpf){if(raw.cpfCnpj)throw fail("Selecione somente um CPF.");raw.cpfCnpj=await billingDocs.getForPayment(db,user,env);}
 const input=normalize(raw);
 if(input.cpfCnpj&&input.cpfCnpj.length!==11)throw fail("Informe um CPF válido.");
 // Sandbox provider always receives the approved sample document, never the account CPF.
 const providerCpf="24971563792";
 if(!cfg.enabled||input.paymentMethod==="pix_automatic"&&!cfg.pixAutomatic)throw fail("Forma de pagamento indisponível no sandbox.",503);
 api=api||client(env);
 // Hash normalized non-PII order parameters; CPF/CNPJ never persists in our DB.
 const hash=createHash("sha256").update(JSON.stringify([input.plan,input.billing,input.paymentMethod,input.code,...(input.installmentCount>1?[input.installmentCount]:[])])).digest("hex");
 let order;
 try{order=await db.$transaction(async tx=>{
  const previous=await tx.asaasOrder.findUnique({where:{accountId_requestKey:{accountId:user.id,requestKey:input.idempotencyKey}}});
  if(previous){if(previous.requestHash!==hash)throw fail("Esta referência já foi usada para outro pedido.",409);return {...previous,existing:true};}
  const active=await tx.asaasOrder.findFirst({where:{accountId:user.id,OR:[{status:{in:["CREATING","OPEN","REVIEW"]}},{recurring:true,recurrenceStatus:{in:["PENDING","ACTIVE"]}}]},select:{id:true}});
  if(active)throw fail("Já existe um pedido ou recorrência. Consulte ou cancele antes de criar outro.",409);
  const student=await tx.student.findUnique({where:{id:user.id}});userAllowed(student,env);

  if(input.plan==="pro"&&effectivePlan(student,now)==="premium")throw fail("Seu plano Premium ainda está vigente.",409);
  const cost=await price(tx,input,student,now);
  if(saveBillingCpf){if(!input.cpfCnpj||input.cpfCnpj.length!==11)throw fail("Apenas CPF pode ser salvo.");await billingDocs.saveOwn(tx,user,{cpf:input.cpfCnpj,consent:true},env);}
  return tx.asaasOrder.create({data:{id:randomBytes(16).toString("hex"),accountId:user.id,requestKey:input.idempotencyKey,requestHash:hash,plan:input.plan.toUpperCase(),billing:input.billing,paymentMethod:input.paymentMethod,installmentCount:input.installmentCount,...cost,recurring:input.billing==="monthly"&&input.paymentMethod!=="pix",recurrenceStatus:input.billing==="monthly"&&input.paymentMethod!=="pix"?"PENDING":null}});
 },{isolationLevel:"Serializable"});}catch(e){if(["P2002","P2034"].includes(e.code))throw fail("Pedido em processamento. Consulte o status.",409);throw e;}
 if(order.existing)return orderPublic(order);
 let patch={status:"OPEN"};
 try{
  // Hosted card identification and PAN/CVV are supplied exclusively to Asaas.
  // Direct Pix needs a dedicated customer with notifications disabled.
  let customerId=null;
  if(input.paymentMethod!=="card"||input.sandboxCard){
   const customer=await api.post("/customers",{name:"Vestibule Sandbox QA",cpfCnpj:providerCpf,notificationDisabled:true,externalReference:order.id});
   customerId=providerId(customer.id);
   await db.asaasOrder.update({where:{id:order.id},data:{customerId}});
  }
  const value=order.amountCents/100,description="Vestibule "+order.plan;
  if(input.paymentMethod==="card"&&input.sandboxCard){
   // Official sandbox sample data only; never send real card or identity data.
   const customerCard={holderName:"Vestibule Sandbox QA",...input.sandboxCard};
   const holderInfo={name:"Vestibule Sandbox QA",email:"vestibule-qa@example.invalid",cpfCnpj:providerCpf,postalCode:"89223005",addressNumber:"277",phone:"4738010919",mobilePhone:"47998781877"};
   const common={customer:customerId,billingType:"CREDIT_CARD",value,description,externalReference:order.id,creditCard:customerCard,creditCardHolderInfo:holderInfo,remoteIp:"203.0.113.10"};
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
  }else if(input.paymentMethod==="card"){
   const callbackUrl="https://vestibule.com.br/checkout/"+order.plan.toLowerCase()+"?billing="+order.billing+"&method=card&order="+encodeURIComponent(order.id);
   const checkout=await api.post("/checkouts",{billingTypes:["CREDIT_CARD"],chargeTypes:[order.recurring?"RECURRENT":"DETACHED"],minutesToExpire:60,externalReference:order.id,callback:{successUrl:callbackUrl,cancelUrl:callbackUrl,expiredUrl:callbackUrl},items:[{name:description,description,quantity:1,value,imageBase64:readFileSync(join(__dirname,"../assets/asaas-checkout-icon.png")).toString("base64")}],...(order.recurring?{subscription:{cycle:"MONTHLY",nextDueDate:currentDate(now)}}:{})});
   const providerCheckoutId=providerId(checkout.id);await db.asaasOrder.update({where:{id:order.id},data:{providerCheckoutId}});
   patch={...patch,providerCheckoutId,hostedUrl:hostedLink(checkout)};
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
  if(!patch.hostedUrl&&!patch.qrPayload&&!(input.sandboxCard&&(patch.providerPaymentId||patch.providerSubscriptionId)))throw fail("O Asaas não retornou um meio de pagamento utilizável.",502);
  await db.asaasOrder.updateMany({where:{id:order.id,status:"CREATING"},data:patch});
  return orderPublic(await db.asaasOrder.findUnique({where:{id:order.id}}));
 }catch(error){
  // A remote write may have succeeded even if a subsequent response was lost.
  // Never retry automatically or generate a second charge.
  const existing=await db.asaasOrder.findUnique({where:{id:order.id}});
  const definitive=error.providerStatus>=400&&error.providerStatus<500&&!existing?.providerPaymentId&&!existing?.providerCheckoutId&&!existing?.providerAuthorizationId;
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
 return orderPublic(await db.asaasOrder.update({where:{id},data:{...(row.status==="CONFIRMED"?{}:{status:"CANCELED"}),...(row.recurring?{recurrenceStatus:"CANCELED"}:{})}}));
}
module.exports={normalize,price,createOrder,listOrders,lookupOrder,cancelOrder,orderPublic,addMonths,userAllowed,cancelPixSubscription};