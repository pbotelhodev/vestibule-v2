const test=require("node:test");
const assert=require("node:assert/strict");
const provider=require("../src/services/AsaasClient");
const svc=require("../src/services/AsaasOrderService");
const wh=require("../src/services/AsaasWebhookService");
const env={ASAAS_ENV:"sandbox",ASAAS_API_KEY:"$aact_hmlg_fixture",ASAAS_WEBHOOK_TOKEN:"fixture-webhook-token-long-enough",ASAAS_WEBHOOK_READY:"true",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"student",ASAAS_PIX_AUTOMATIC_ENABLED:"true"};
const user={id:"student",accountScope:"PERSONAL",role:"STUDENT",status:"ACTIVE",planActive:"FREE",planExpiresAt:null,planStartedAt:null,planPaidCents:null};
const input={plan:"pro",billing:"annual",paymentMethod:"pix",idempotencyKey:"fixture-0000000000",cpfCnpj:"249.715.637-92",payerName:"Sandbox Test"};
const now=new Date("2027-01-01T12:00:00.000Z");
test("sandbox alone is allowed, webhook token checked constant time, no real account",()=>{
 assert.equal(provider.config("student",env).enabled,true);
 assert.equal(provider.config("other",env).enabled,false);
 assert.equal(provider.config("student",{...env,ASAAS_WEBHOOK_READY:"false"}).enabled,false);
 assert.equal(provider.config("student",{...env,ASAAS_ENV:"production"}).enabled,false);
 assert.equal(provider.config("student",{...env,ASAAS_API_KEY:"$aact_prod_fixture"}).enabled,false);
 assert.equal(provider.validWebhookToken(env.ASAAS_WEBHOOK_TOKEN,env),true);
 assert.equal(provider.validWebhookToken("wrong",env),false);
});
test("provider endpoint fixed; no redirects or secrets echoed",async()=>{
 const calls=[];const api=provider.client(env,async(url,req)=>{calls.push([url,req]);return {ok:true,json:async()=>({id:"fixture"})};});
 await api.post("/payments",{value:10});
 assert.equal(calls[0][0],"https://api-sandbox.asaas.com/v3/payments");
 assert.equal(calls[0][1].redirect,"error");
 await assert.rejects(()=>api.get("//api.asaas.com"),{status:400});
});
test("annual one-time and monthly consent; card PAN not accepted",()=>{
 assert.equal(svc.normalize(input).cpfCnpj,"24971563792");
 assert.throws(()=>svc.normalize({...input,cardNumber:"4111111111111111"}),{status:400});
 assert.throws(()=>svc.normalize({...input,billing:"monthly",paymentMethod:"card"}),{status:400});
 assert.throws(()=>svc.normalize({...input,billing:"monthly",paymentMethod:"card",consentRecurring:true,payerName:undefined,cpfCnpj:undefined}),{status:400});
 assert.throws(()=>svc.normalize({...input,cpfCnpj:"11111111111"}),{status:400});
});
function fixture(initialStudent=user){
 let order=null;let student={...initialStudent};const payments=new Map(),events=new Map(),invoices=new Map(),calls=[];
 const db={
  $transaction:fn=>fn(db),
  student:{findUnique:async()=>({...student}),update:async q=>{student={...student,...q.data};calls.push("student.update");return student;},updateMany:async q=>{const term=q.where;const equal=(x,y)=>x instanceof Date||y instanceof Date?+new Date(x)===+new Date(y):x===y;if(!["planActive","planStartedAt","planExpiresAt","planPaidCents"].every(k=>equal(student[k],term[k])))return {count:0};student={...student,...q.data};return {count:1};}},
  couponRedemption:{findFirst:async()=>null,updateMany:async()=>({count:0})},
  asaasOrder:{
   findUnique:async()=>order,
   findFirst:async q=>q.where.accountId===student.id&&(q.where.id===undefined||q.where.id===order?.id)?order:null,
   findMany:async()=>order?[order]:[],
   create:async q=>{order={...q.data,status:"CREATING",createdAt:now};return {...order};},
   update:async q=>{order={...order,...q.data};return {...order};},
   updateMany:async q=>{if(order?.status!==q.where.status)return {count:0};order={...order,...q.data};return {count:1};},
  },
  asaasPayment:{findUnique:async q=>payments.get(q.where.id)||null,findFirst:async()=>null,create:async q=>{payments.set(q.data.id,q.data);return q.data;},upsert:async q=>{const p=payments.has(q.where.id)?{...payments.get(q.where.id),...q.update}:q.create;payments.set(q.where.id,p);return p;},update:async q=>{payments.set(q.where.id,{...payments.get(q.where.id),...q.data});}},
  billingInvoice:{findUnique:async q=>invoices.get(q.where.paymentRef)||null,create:async q=>{invoices.set(q.data.paymentRef,q.data);return q.data;},update:async q=>{const row={...invoices.get(q.where.paymentRef),...q.data};invoices.set(q.where.paymentRef,row);return row;}},
  asaasWebhookEvent:{findUnique:async q=>events.get(q.where.id)||null,create:async q=>{if(events.has(q.data.id))throw Object.assign(Error("duplicate"),{code:"P2002"});events.set(q.data.id,q.data);return q.data;},update:async q=>{const row={...events.get(q.where.id),...q.data};events.set(q.where.id,row);return row;},findMany:async q=>[...events.values()].filter(row=>row.event.startsWith(q.where.event.startsWith))}
 };
 return {db,payments,events,invoices,calls,get student(){return student;},get order(){return order;}};
}
const mockPix=()=>({calls:[],async post(path,body){this.calls.push([path,body]);if(path==="/customers")return {id:"cus_fixture"};if(path==="/payments")return {id:"pay_fixture"};throw Error("unexpected POST");},async get(path){this.calls.push([path]);if(path.endsWith("/pixQrCode"))return {payload:"fixture",encodedImage:"aGVsbG8=",expirationDate:"2027-01-01"};throw Error("unexpected GET");}});
test("creation quote is server-owned, returns QR, no activation and idempotent replay",async()=>{
 const f=fixture(),api=mockPix();
 const order=await svc.createOrder(f.db,user,input,{env,api,now});
 assert.equal(order.amountCents,24900);assert.equal(order.status,"OPEN");assert.equal(order.qr.payload,"fixture");
 assert.equal(f.student.planActive,"FREE");assert.equal(f.invoices.size,0);
 assert.equal(api.calls[0][1].notificationDisabled,true);assert.equal(api.calls[0][1].email,undefined);
 assert.equal(api.calls[1][1].value,249);assert.equal(f.order.cpfCnpj,undefined);assert.equal(f.order.payerName,undefined);
 await svc.createOrder(f.db,user,input,{env,api,now});assert.equal(api.calls.length,3);
 await assert.rejects(()=>svc.createOrder(f.db,user,{...input,plan:"premium"},{env,api,now}),{status:409});
});
test("financial confirmation only through verified provider status, duplicate events/payment and refund",async()=>{
 const f=fixture(),api=mockPix();const order=await svc.createOrder(f.db,user,input,{env,api,now});
 let state="PENDING";const p={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:249,externalReference:order.id};
 const verified={get:async()=>({...p,status:state})};
 const payload={id:"evt_1",event:"PAYMENT_CONFIRMED",payment:{...p,status:"CONFIRMED"}};
 await wh.webhook(f.db,payload,{env,api:verified,now});
 assert.equal(f.student.planActive,"FREE");assert.equal(f.invoices.get("asaas-sandbox:pay_fixture").status,"PENDING");
 state="RECEIVED";await wh.webhook(f.db,{...payload,id:"evt_2"},{env,api:verified,now});
 assert.equal(f.student.planActive,"PRO");assert.equal(f.student.planExpiresAt.toISOString(),"2028-01-01T12:00:00.000Z");
 assert.equal(f.invoices.get("asaas-sandbox:pay_fixture").status,"CONFIRMED");
 await wh.webhook(f.db,{...payload,id:"evt_2"},{env,api:verified,now});
 await wh.webhook(f.db,{...payload,id:"evt_3"},{env,api:verified,now});
 assert.equal(f.calls.length,1);
 state="REFUNDED";await wh.webhook(f.db,{...payload,id:"evt_4",event:"PAYMENT_REFUNDED"},{env,api:verified,now});
 assert.equal(f.student.planActive,"FREE");assert.equal(f.invoices.get("asaas-sandbox:pay_fixture").status,"REFUNDED");
});
test("amount or customer mismatch not credited",async()=>{
 const f=fixture();const result=await svc.createOrder(f.db,user,input,{env,api:mockPix(),now});
 const data={id:"pay_fixture",customer:"cus_other",billingType:"PIX",value:249,status:"RECEIVED",externalReference:result.id};
 assert.equal(wh.matchOrder(f.order,data),false);
 assert.equal(wh.matchOrder(f.order,{...data,customer:"cus_fixture",value:1}),false);
});
test("sandbox cards cannot bypass fictitious-card validation via hosted checkout",async()=>{
 for(const billing of ["monthly","annual"]){
  const f=fixture(),api={post:async()=>assert.fail("No remote request for missing sandbox card")};
  await assert.rejects(()=>svc.createOrder(f.db,user,{...input,billing,paymentMethod:"card",consentRecurring:true},{env,api,now}),{status:400});
  assert.equal(f.order,null);
 }
 const previous=svc.orderPublic({id:"old",status:"OPEN",paymentMethod:"card",plan:"PRO",hostedUrl:"https://sandbox.asaas.com/checkoutSession/show?id=checkout_fixture"});
 assert.equal(previous.hostedUrl,null);assert.equal(previous.legacyHosted,true);
});
test("price drift is blocked before saving or contacting provider",async()=>{
 const f=fixture(),api={post:async()=>assert.fail("No remote request for stale amount")};
 await assert.rejects(()=>svc.createOrder(f.db,user,{...input,expectedAmountCents:24899},{env,api,now}),{status:409});
 assert.equal(f.order,null);
 const valid=await svc.createOrder(f.db,user,{...input,expectedAmountCents:24900},{env,api:mockPix(),now});
 assert.equal(valid.amountCents,24900);
});

test("Pix Automatic uses immediate originalValue and does not activate until financial confirmation",async()=>{
 const f=fixture(),calls=[];
 const api={post:async(path,body)=>{calls.push([path,body]);return path==="/customers"?{id:"cus_fixture"}:{id:"auth_fixture",status:"CREATED",payload:"qr-fixture",encodedImage:"aGVsbG8=",immediateQrCode:{expirationDate:"2027-01-01 13:00:00"}};},delete:async path=>{calls.push([path]);return {};}};
 const request={...input,billing:"monthly",paymentMethod:"pix_automatic",consentRecurring:true};
 await assert.rejects(()=>svc.createOrder(f.db,user,request,{env:{...env,ASAAS_PIX_AUTOMATIC_ENABLED:"false"},api,now}),{status:503});
 assert.equal(calls.length,0);
 const order=await svc.createOrder(f.db,user,request,{env,api,now});
 assert.equal(order.qr.payload,"qr-fixture");
 assert.equal(calls[1][1].immediateQrCode.originalValue,24.9);
 assert.equal(calls[1][1].paymentCreationMode,"SUBSCRIPTION");
 assert.equal(calls[1][1].retryPolicy,"NOT_ALLOWED");
 assert.equal(f.student.planActive,"FREE");
 const canceled=await svc.cancelOrder(f.db,user,order.id,{env,api});assert.equal(canceled.recurrenceStatus,"CANCELED");
 assert.equal(calls.at(-1)[0],"/pix/automatic/authorizations/auth_fixture");
});

test("affiliate financial ledger uses original server-owned coupon and is recorded once",async()=>{
 const f=fixture();const redemptions=new Map();
 f.db.staffAccess={findFirst:async()=>({studentId:"seller",linkedStudentId:null}),findUnique:async()=>({studentId:"seller",linkedStudentId:null,commissionBps:1000})};
 f.db.couponRedemption={
   findUnique:async q=>redemptions.get(q.where.paymentRef)||null,
   findFirst:async()=>null,
   create:async q=>{const row={...q.data,createdAt:now};redemptions.set(q.data.paymentRef,row);return row;},
   updateMany:async q=>{const prior=redemptions.get(q.where.paymentRef);if(prior)redemptions.set(prior.paymentRef,{...prior,...q.data});return{count:prior?1:0};},
 };
 const order=await svc.createOrder(f.db,user,{...input,code:"PROMO"},{env,api:mockPix(),now});
 assert.equal(order.amountCents,23655);
 const data={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:236.55,externalReference:order.id,status:"RECEIVED"};
 const api={get:async()=>data};
 await wh.webhook(f.db,{id:"evt_aff",event:"PAYMENT_RECEIVED",payment:{id:data.id}},{env,api,now});
 await wh.webhook(f.db,{id:"evt_aff2",event:"PAYMENT_CONFIRMED",payment:{id:data.id}},{env,api,now});
 assert.equal(redemptions.size,1);
 assert.equal(redemptions.get("asaas-sandbox:pay_fixture").sellerId,"seller");
 assert.equal(redemptions.get("asaas-sandbox:pay_fixture").commissionCents,2366);
 assert.equal(f.invoices.size,1);
 data.status="REFUNDED";await wh.webhook(f.db,{id:"evt_aff3",event:"PAYMENT_REFUNDED",payment:{id:data.id}},{env,api,now});
 assert.equal(redemptions.get("asaas-sandbox:pay_fixture").status,"REFUNDED");
});
test("webhook route refuses missing authentication before database or API access",async()=>{
 const router=require("../src/routes/AsaasRoute");
 const hook=router.stack.find(l=>l.route?.path==="/webhook").route.stack.at(-1).handle;
 let status;
 await hook({get:()=>undefined},{status:n=>{status=n;return{json(){}};}},()=>assert.fail("unexpected next"));
 assert.equal(status,401);
});

test("checkout requires authenticated allowlisted account, not a separate phone verification",async()=>{
 const f=fixture(),api=mockPix(),phoneVerification={smsReady:()=>{throw Error("checkout must not consult SMS");}};
 const order=await svc.createOrder(f.db,user,input,{env,api,now,phoneVerification});
 assert.equal(order.status,"OPEN");assert.equal(api.calls.length,3);
 await assert.rejects(()=>svc.createOrder(f.db,{...user,id:"other"},input,{env,api,now}),{status:403});
});

test("webhook ACK queue durably stores only identifiers, removes PII, retries once and activates only through verified provider",async()=>{
 const f=fixture(),order=await svc.createOrder(f.db,user,input,{env,api:mockPix(),now});
 const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:249,externalReference:order.id,status:"RECEIVED",email:"private@example.invalid",cpfCnpj:"secret"};
 const event={id:"evt_05b708f961d739ea7eba7e4db318f621&368604920",event:"PAYMENT_RECEIVED",payment,unsafe:"secret"};
 await wh.enqueueWebhook(f.db,event);await wh.enqueueWebhook(f.db,event);
 assert.equal(f.events.size,1);assert.equal(f.student.planActive,"FREE");
 assert(!f.events.get(event.id).event.includes("private@example.invalid"));assert(!f.events.get(event.id).event.includes("secret"));
 await wh.drainWebhookQueue(f.db,{env,api:{get:async()=>payment},now});
 assert.equal(f.events.get(event.id).event,"PAYMENT_RECEIVED");
 assert.equal(f.student.planActive,"PRO");
 await wh.drainWebhookQueue(f.db,{env,api:{get:async()=>payment},now});
 assert.equal(f.calls.length,1);
});

test("authenticated reconciliation only trusts provider and same owned order, no invented webhook event",async()=>{
 const f=fixture(),order=await svc.createOrder(f.db,user,input,{env,api:mockPix(),now});
 const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:249,externalReference:order.id,status:"RECEIVED"};
 const result=await wh.reconcileOrder(f.db,user,order.id,{env,api:{get:async path=>{assert.equal(path,"/payments/pay_fixture");return payment;}},now});
 assert.equal(result.status,"CONFIRMED");assert.equal(result.reconciled,true);
 assert.equal(f.events.size,0);assert.equal(f.student.planActive,"PRO");
 await wh.reconcileOrder(f.db,user,order.id,{env,api:{get:async()=>payment},now});
 assert.equal(f.calls.length,1);
 await assert.rejects(()=>wh.reconcileOrder(f.db,{...user,id:"other"},order.id,{env,api:{get:async()=>{throw Error("unauthorized");}},now}),{status:403});
});

test("hosted card binds only exact server checkout/subscription, not external reference alone",()=>{
 const order={id:"order",paymentMethod:"card",amountCents:2490,providerCheckoutId:"checkout_123",providerSubscriptionId:null,customerId:null};
 const payment={id:"pay_fixture",customer:"cus_fixture",value:24.9,billingType:"CREDIT_CARD",checkoutSession:"checkout_123",externalReference:"order"};
 assert.equal(wh.matchOrder(order,payment),true);
 assert.equal(wh.matchOrder(order,{...payment,checkoutSession:"other"}),false);
 assert.equal(wh.matchOrder(order,{...payment,value:1}),false);
 assert.equal(wh.matchOrder({...order,providerSubscriptionId:"sub_1"},{...payment,checkoutSession:null,subscription:"sub_1"}),true);
});
test("Pix mensal manual charges a single cycle, no automatic authorization, even when auto is unavailable",async()=>{
 for(const plan of ["pro","premium"]){
  const f=fixture(),api=mockPix(),amount=plan==="pro"?24.9:44.9;
  const envNoAuto={...env,ASAAS_PIX_AUTOMATIC_ENABLED:"false"};
  const order=await svc.createOrder(f.db,user,{...input,plan,billing:"monthly",paymentMethod:"pix"},{env:envNoAuto,api,now});
  assert.equal(order.amountCents,Math.round(amount*100));assert.equal(order.recurring,false);assert.equal(order.recurrenceStatus,null);
  assert.equal(api.calls[1][0],"/payments");assert.equal(api.calls[1][1].billingType,"PIX");
  const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:amount,externalReference:order.id,status:"RECEIVED"};
  await wh.webhook(f.db,{id:"evt_monthly",event:"PAYMENT_RECEIVED",payment:{id:payment.id}},{env:envNoAuto,api:{get:async()=>payment},now});
  assert.equal(f.student.planActive,plan.toUpperCase());assert.equal(f.student.planExpiresAt.toISOString(),"2027-02-01T12:00:00.000Z");
  assert.equal(f.order.recurring,false);
 }
});
test("bank Pix Automatic cancellation stops linked subscription and preserves settled access",async()=>{
 const f=fixture(),calls=[];
 const api={post:async path=>path==="/customers"?{id:"cus_fixture"}:{id:"auth_fixture",subscriptionId:"sub_fixture",paymentId:"pay_fixture",payload:"qr",encodedImage:"aGVsbG8="},get:async path=>{
  if(path==="/payments/pay_fixture")return {id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:24.9,externalReference:f.order.id,status:"RECEIVED"};
  if(path==="/pix/automatic/authorizations/auth_fixture")return {id:"auth_fixture",customerId:"cus_fixture",subscriptionId:"sub_fixture",status:"CANCELLED"};
  if(path==="/subscriptions/sub_fixture")return {id:"sub_fixture",customer:"cus_fixture"};
  throw Error("unexpected path "+path);
 },delete:async path=>{calls.push(path);return {deleted:true};}};
 await svc.createOrder(f.db,user,{...input,billing:"monthly",paymentMethod:"pix_automatic",consentRecurring:true},{env,api,now});
 await wh.webhook(f.db,{id:"evt_paid",event:"PAYMENT_RECEIVED",payment:{id:"pay_fixture"}},{env,api,now});
 const expiry=f.student.planExpiresAt;
 const event={id:"evt_cancel",event:"PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED",authorization:{id:"auth_fixture",customerId:"cus_fixture",subscriptionId:"sub_fixture",status:"CANCELLED"}};
 await wh.webhook(f.db,event,{env,api,now});assert.deepEqual(calls,["/subscriptions/sub_fixture"]);
 assert.equal(f.order.recurrenceStatus,"CANCELED");assert.equal(f.order.status,"CONFIRMED");assert.equal(f.student.planActive,"PRO");assert.equal(+f.student.planExpiresAt,+expiry);
 await wh.webhook(f.db,event,{env,api,now});assert.equal(calls.length,1);
});
test("unverified Pix cancellation cannot cancel a linked subscription",async()=>{
 const f=fixture();const api={post:async path=>path==="/customers"?{id:"cus_fixture"}:{id:"auth_fixture",subscriptionId:"sub_fixture",payload:"qr",encodedImage:"aGVsbG8="},get:async()=>({id:"auth_fixture",status:"ACTIVE",customerId:"cus_fixture"}),delete:async()=>assert.fail("no unverified cancel")};
 await svc.createOrder(f.db,user,{...input,billing:"monthly",paymentMethod:"pix_automatic",consentRecurring:true},{env,api,now});
 await assert.rejects(()=>wh.webhook(f.db,{id:"evt_fake",event:"PIX_AUTOMATIC_RECURRING_AUTHORIZATION_CANCELLED",authorization:{id:"auth_fixture",customerId:"cus_fixture",status:"CANCELLED"}},{env,api,now}),{status:409});assert.equal(f.order.recurrenceStatus,"PENDING");
});
test("sandbox card is fictitious only; direct monthly and annual card do not use hosted checkout",async()=>{
 const card={number:"4539656048392220",expiryMonth:"12",expiryYear:"2035",ccv:"123"};
 assert.throws(()=>svc.normalize({...input,paymentMethod:"card",sandboxCard:{...card,number:"4111111111111111"}}),{status:400});
 for(const billing of ["annual","monthly"]){
  const f=fixture(),calls=[];
  const api={post:async(path,body)=>{calls.push([path,body]);if(path==="/customers")return {id:"cus_fixture"};if(path==="/payments")return {id:"pay_fixture"};if(path==="/subscriptions")return {id:"sub_fixture",status:"ACTIVE"};throw Error("unexpected");}};
  const order=await svc.createOrder(f.db,user,{...input,cpfCnpj:"52998224725",billing,paymentMethod:"card",sandboxCard:card,consentRecurring:true},{env,api,now});
  assert.equal(calls[0][1].cpfCnpj,"24971563792");assert.equal(calls[1][1].creditCardHolderInfo.cpfCnpj,"24971563792");assert.ok(!JSON.stringify(calls).includes("52998224725"));
  assert.equal(order.hostedUrl,null);assert.equal(calls[1][0],billing==="monthly"?"/subscriptions":"/payments");assert.equal(calls[1][1].billingType,"CREDIT_CARD");
  assert.ok(!JSON.stringify(f.order).includes(card.number));assert.equal(order.amountCents,billing==="monthly"?2490:24900);
 }
});
test("annual card installments: validate 1-10, reconcile the entire group once, refund as a group",async()=>{
 const card={number:"4539656048392220",expiryMonth:"12",expiryYear:"2035",ccv:"123"};
 const request={...input,paymentMethod:"card",sandboxCard:card,installmentCount:10};
 assert.throws(()=>svc.normalize({...request,installmentCount:11}),{status:400});
 assert.throws(()=>svc.normalize({...request,billing:"monthly",consentRecurring:true}),{status:400});
 assert.throws(()=>svc.normalize({...input,installmentCount:10}),{status:400});
 const f=fixture();let state="PENDING",wrong=false;let posted;
 const api={post:async(path,body)=>{if(path==="/customers")return {id:"cus_fixture"};posted=body;return {id:"pay_1",installment:"inst_fixture"};},get:async(path)=>{const rows=Array.from({length:10},(_,i)=>({id:"pay_"+(i+1),installment:"inst_fixture",customer:"cus_fixture",externalReference:f.order.id,billingType:"CREDIT_CARD",value:wrong&&i===0?25:24.9,netValue:23.7,status:state}));if(path.startsWith("/installments/"))return {data:rows,hasMore:false};return rows.find(p=>path.endsWith("/"+p.id));}};
 const order=await svc.createOrder(f.db,user,request,{env,api,now});
 assert.equal(order.installmentCount,10);assert.equal(posted.totalValue,249);assert.equal(posted.installmentCount,10);assert.equal(posted.value,undefined);
 const event=i=>({id:"evt_install_"+i,event:"PAYMENT_CONFIRMED",payment:{id:"pay_"+i}});
 await wh.webhook(f.db,event(1),{env,api,now});assert.equal(f.student.planActive,"FREE");assert.equal(f.invoices.size,1);
 wrong=true;await assert.rejects(()=>wh.webhook(f.db,event(2),{env,api,now}),{status:409});wrong=false;
 state="CONFIRMED";await wh.webhook(f.db,event(2),{env,api,now});await wh.webhook(f.db,event(3),{env,api,now});assert.equal(f.student.planActive,"PRO");assert.equal(f.calls.length,1);assert.equal(f.invoices.size,1);assert.equal(f.invoices.get("asaas-sandbox:inst_fixture").amountCents,24900);assert.equal(f.invoices.get("asaas-sandbox:inst_fixture").gatewayNetCents,23700);assert.equal(f.invoices.get("asaas-sandbox:inst_fixture").gatewayReceivedCents,0);
 state="REFUNDED";await wh.webhook(f.db,{...event(4),event:"PAYMENT_REFUNDED"},{env,api,now});assert.equal(f.student.planActive,"FREE");assert.equal(f.invoices.get("asaas-sandbox:inst_fixture").status,"REFUNDED");
});

test("canceling a recurring subscription preserves a payment confirmed while cancellation is in flight",async()=>{
 const f=fixture(),card={number:"4539656048392220",expiryMonth:"12",expiryYear:"2035",ccv:"123"};
 const api={post:async path=>path==="/customers"?{id:"cus_fixture"}:{id:"sub_fixture",status:"ACTIVE"}};
 const order=await svc.createOrder(f.db,user,{...input,billing:"monthly",paymentMethod:"card",sandboxCard:card,consentRecurring:true,expectedAmountCents:2490},{env,api,now});
 const payment={id:"pay_fixture",customer:"cus_fixture",subscription:"sub_fixture",billingType:"CREDIT_CARD",value:24.9,externalReference:order.id,status:"CONFIRMED"};
 const cancelApi={delete:async path=>{assert.equal(path,"/subscriptions/sub_fixture");await wh.webhook(f.db,{id:"evt_race",event:"PAYMENT_CONFIRMED",payment:{id:payment.id}},{env,api:{get:async()=>payment},now});return{deleted:true};}};
 const canceled=await svc.cancelOrder(f.db,user,order.id,{env,api:cancelApi});
 assert.equal(canceled.status,"CONFIRMED");assert.equal(canceled.recurrenceStatus,"CANCELED");
 assert.equal(f.student.planActive,"PRO");assert.equal(f.invoices.get("asaas-sandbox:pay_fixture").status,"CONFIRMED");
});

test("recurring card settlement extends paid access exactly once per verified billing cycle",async()=>{
 const f=fixture(),card={number:"4539656048392220",expiryMonth:"12",expiryYear:"2035",ccv:"123"};
 const providerApi={post:async path=>path==="/customers"?{id:"cus_fixture"}:{id:"sub_fixture",status:"ACTIVE"}};
 const order=await svc.createOrder(f.db,user,{...input,billing:"monthly",paymentMethod:"card",sandboxCard:card,consentRecurring:true},{env,api:providerApi,now});
 const verify=paymentId=>({get:async()=>({id:paymentId,customer:"cus_fixture",subscription:"sub_fixture",billingType:"CREDIT_CARD",value:24.9,externalReference:order.id,status:"CONFIRMED"})});
 const receive=(paymentId,eventId,when)=>wh.webhook(f.db,{id:eventId,event:"PAYMENT_CONFIRMED",payment:{id:paymentId}},{env,api:verify(paymentId),now:when});
 await receive("pay_first","evt_first",now); assert.equal(f.student.planExpiresAt.toISOString(),"2027-02-01T12:00:00.000Z");
 const second=new Date("2027-01-30T12:00:00.000Z");
 await receive("pay_next","evt_next",second); await receive("pay_next","evt_next_repeat",second);
 assert.equal(f.student.planExpiresAt.toISOString(),"2027-03-01T12:00:00.000Z");assert.equal(f.invoices.size,2);assert.equal(f.calls.length,2);
});
test("annual Premium upgrade validates remaining Pro credit before creating the charge",async()=>{
 const pro={...user,planActive:"PRO",planStartedAt:now,planExpiresAt:new Date("2027-02-01T12:00:00.000Z"),planPaidCents:2490};
 const f=fixture(pro), api=mockPix();
 const order=await svc.createOrder(f.db,pro,{...input,plan:"premium",expectedAmountCents:42410},{env,api,now});
 assert.equal(f.order.creditCents,2490);assert.equal(order.amountCents,42410);assert.equal(api.calls[1][1].value,424.1);
 const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:424.1,externalReference:order.id,status:"RECEIVED"};
 await wh.webhook(f.db,{id:"evt_upgrade",event:"PAYMENT_RECEIVED",payment:{id:payment.id}},{env,api:{get:async()=>payment},now});
 assert.equal(f.student.planActive,"PREMIUM");assert.equal(f.student.planExpiresAt.toISOString(),"2028-01-01T12:00:00.000Z");
 const wrong=fixture(pro), disabledApi={post:async()=>assert.fail("stale or incorrect upgrade quote must never reach gateway")};
 await assert.rejects(()=>svc.createOrder(wrong.db,pro,{...input,plan:"premium",expectedAmountCents:44900},{env,api:disabledApi,now}),{status:409});
});


test("saved card token is encrypted, hidden until confirmation and reused only with account reauthentication",async()=>{
 const bcrypt=require("bcrypt"),cards=require("../src/services/SavedPaymentCardService");
 const secureEnv={...env,BILLING_CPF_KEY:Buffer.alloc(32,9).toString("base64")};
 const account={...user,passwordHash:bcrypt.hashSync("correct-password",4)};
 const f=fixture(account),stored=new Map();
 const model=source=>({
  create:async({data})=>{stored.set(data.id,data);return data;},
  findFirst:async({where})=>{const row=[...stored.values()].find(r=>r.studentId===where.studentId&&r.environment===where.environment&&(!where.id||where.id===r.id)&&source().status==="CONFIRMED"&&source().accountId===where.sourceOrder.accountId);return row?{...row,sourceOrder:{customerId:source().customerId}}:null;},
  deleteMany:async({where})=>{for(const [key,row] of stored)if(row.studentId===where.studentId&&row.environment===where.environment)stored.delete(key);}
 });
 f.db.savedPaymentCard=model(()=>f.order);
 const fakeToken="fixture_token_1234567890",card={number:"4539656048392220",expiryMonth:"12",expiryYear:"2035",ccv:"123"};
 const apiCalls=[];
 const api={post:async(path,body)=>{apiCalls.push([path,body]);if(path==="/customers")return {id:"cus_saved"};if(path==="/creditCard/tokenizeCreditCard")return {creditCardToken:fakeToken};if(path==="/payments")return {id:"pay_saved"};throw Error("Unexpected request");}};
 const order=await svc.createOrder(f.db,account,{...input,paymentMethod:"card",sandboxCard:card,saveCard:true},{env:secureEnv,api,now});
 assert.equal(apiCalls[2][1].creditCardToken,fakeToken);assert.equal(apiCalls[2][1].creditCard,undefined);
 assert.equal((await cards.getOwn(f.db,account,secureEnv)).card,null);
 const raw=[...stored.values()][0];assert.ok(raw.ciphertext);assert.ok(!JSON.stringify(raw).includes(fakeToken));assert.ok(!JSON.stringify(raw).includes(card.number));assert.equal(raw.ccv,undefined);
 await wh.webhook(f.db,{id:"evt_save",event:"PAYMENT_CONFIRMED",payment:{id:"pay_saved"}},{env:secureEnv,api:{get:async()=>({id:"pay_saved",customer:"cus_saved",billingType:"CREDIT_CARD",value:249,externalReference:order.id,status:"CONFIRMED"})},now});
 assert.deepEqual((await cards.getOwn(f.db,account,secureEnv)).card,{id:order.id,brand:"Visa",last4:"2220"});
 const g=fixture(account);g.db.savedPaymentCard=model(()=>f.order);
 const subsequent={...input,plan:"premium",paymentMethod:"card",savedCardId:order.id,savedCardVerification:"wrong",installmentCount:2};
 await assert.rejects(()=>svc.createOrder(g.db,account,subsequent,{env:secureEnv,api:{post:async()=>assert.fail("Incorrect password charged")},now,sessionId:"session-a"}),{status:403});
 const reusedCalls=[];
 const next=await svc.createOrder(g.db,account,{...subsequent,savedCardVerification:"correct-password"},{env:secureEnv,api:{post:async(path,body)=>{reusedCalls.push([path,body]);return {id:"pay_reused",installment:"grp_reused"};}},now,sessionId:"session-a"});
 assert.equal(next.installmentCount,2);assert.equal(reusedCalls.length,1);assert.equal(reusedCalls[0][0],"/payments");assert.equal(reusedCalls[0][1].customer,"cus_saved");assert.equal(reusedCalls[0][1].creditCardToken,fakeToken);assert.equal(reusedCalls[0][1].creditCard,undefined);
 const other={...account,id:"other"};assert.equal((await cards.getOwn(g.db,other,{...secureEnv,ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"student,other"})).card,null);
 await cards.removeOwn(g.db,account,secureEnv);assert.equal((await cards.getOwn(g.db,account,secureEnv)).card,null);
});


test("Google saved-card verification sends a one-time email code tied to the current session and card",async()=>{
 const v=require("../src/services/SavedCardVerificationService"),secureEnv={...env,BILLING_CPF_KEY:Buffer.alloc(32,11).toString("base64")};
 const account={...user,email:"fixture@example.invalid",emailVerifiedAt:now,passwordHash:null};
 let row=null,mail=null;
 const db={student:{findUnique:async()=>account},savedPaymentCard:{findFirst:async()=>({id:"card-fixture",brand:"Visa",last4:"2220"})},$transaction:fn=>fn(db),studentEmailToken:{
  findUnique:async()=>row,upsert:async({create})=>{row={id:"code-fixture",...create,updatedAt:now};return row;},
  updateMany:async({where,data})=>{if(!row||row.consumedAt||where.fingerprint!==row.fingerprint||where.tokenHash!==row.tokenHash||where.email!==row.email||+row.expiresAt<=+where.expiresAt.gt)return {count:0};row={...row,...data};return {count:1};}
 }};
 assert.equal(await v.method(db,account),"email");
 await v.requestCode(db,account,"session-a","card-fixture",{env:secureEnv,mailer:async m=>{mail=m;},now});
 const code=mail.text.match(/\b\d{6}\b/)[0];assert.ok(code);assert.notEqual(row.tokenHash,code);assert.ok(!JSON.stringify(row).includes(mail.text));
 await assert.rejects(()=>v.verify(db,account,"session-b","card-fixture",code,secureEnv,now),{status:403});
 await assert.rejects(()=>v.verify(db,account,"session-a","different-card",code,secureEnv,now),{status:403});
 await v.verify(db,account,"session-a","card-fixture",code,secureEnv,now);
 await assert.rejects(()=>v.verify(db,account,"session-a","card-fixture",code,secureEnv,now),{status:403});
});


test("a Premium subscriber may buy Pro with explicit consent; replacement occurs only after confirmation",async()=>{
 const premium={...user,planActive:"PREMIUM",planStartedAt:now,planExpiresAt:new Date("2028-01-01T12:00:00Z"),planPaidCents:44900};
 const f=fixture(premium),api=mockPix();
 await assert.rejects(()=>svc.createOrder(f.db,premium,input,{env,api,now}),{status:409});assert.equal(api.calls.length,0);
 const order=await svc.createOrder(f.db,premium,{...input,replacePremium:true,expectedAmountCents:24900},{env,api,now});
 assert.equal(order.amountCents,24900);assert.equal(f.student.planActive,"PREMIUM");assert.ok(f.order.premiumReplacementTerm);
 const p={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:249,externalReference:order.id,status:"PENDING"};
 await wh.applyPayment(f.db,f.order,p,now,env);assert.equal(f.student.planActive,"PREMIUM");
 await wh.applyPayment(f.db,f.order,{...p,status:"CONFIRMED"},now,env);
 assert.equal(f.student.planActive,"PRO");assert.equal(f.student.planExpiresAt.toISOString(),"2028-01-01T12:00:00.000Z");assert.ok(f.order.premiumReplacementConsumedAt);
 await wh.applyPayment(f.db,f.order,{...p,status:"CONFIRMED"},now,env);assert.equal(f.invoices.size,1);
});
test("a new Premium term or previously consumed consent cannot be downgraded by a delayed charge",async()=>{
 const premium={...user,planActive:"PREMIUM",planStartedAt:now,planExpiresAt:new Date("2028-01-01T12:00:00Z"),planPaidCents:44900};
 const f=fixture(premium);
 const order=await svc.createOrder(f.db,premium,{...input,replacePremium:true},{env,api:mockPix(),now});
 const p={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",value:249,externalReference:order.id,status:"CONFIRMED"};
 await f.db.student.update({data:{planExpiresAt:new Date("2029-01-01T12:00:00Z")}});
 await assert.rejects(()=>wh.applyPayment(f.db,f.order,p,now,env),{status:409});assert.equal(f.student.planActive,"PREMIUM");assert.equal(f.invoices.size,0);
 await f.db.student.update({data:{planExpiresAt:premium.planExpiresAt}});
 await f.db.asaasOrder.update({data:{premiumReplacementConsumedAt:now}});
 await assert.rejects(()=>wh.applyPayment(f.db,f.order,p,now,env),{status:409});assert.equal(f.student.planActive,"PREMIUM");
});

test("extra attempt fixed price, no subscription effects, duplicate and refund safety",async()=>{const credit={...input,product:"attempt",plan:"free",billing:"one_time",expectedAmountCents:500};assert.equal(svc.normalize({...credit,plan:undefined}).plan,"free");for(const change of [{expectedAmountCents:499},{billing:"monthly"},{paymentMethod:"pix_automatic"},{code:"SALE5"},{plan:"premium"},{consentRecurring:true},{installmentCount:2}])assert.throws(()=>svc.normalize({...credit,...change}),{status:400});const f=fixture(),api=mockPix();const order=await svc.createOrder(f.db,user,credit,{env,api,now});assert.equal(order.product,"attempt");assert.equal(order.amountCents,500);assert.equal(order.recurring,false);assert.equal(api.calls[1][1].value,5);await svc.createOrder(f.db,user,credit,{env,api,now});assert.equal(api.calls.length,3);const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",externalReference:order.id,value:5,status:"RECEIVED"};await wh.applyPayment(f.db,f.order,payment,now,env);assert.equal(f.payments.size,1);assert.equal(f.student.planActive,"FREE");assert.equal(f.calls.length,0);assert.equal(f.invoices.get("asaas-sandbox:pay_fixture").billing,"one_time");await wh.applyPayment(f.db,f.order,payment,now,env);assert.equal(f.payments.size,1);assert.equal(wh.matchOrder(f.order,{...payment,id:"pay_other"}),false);await wh.applyPayment(f.db,f.order,{...payment,status:"REFUNDED"},now,env);assert.equal(f.payments.get(payment.id).status,"REFUNDED");assert.equal(f.student.planActive,"FREE");assert.equal(f.calls.length,0);await wh.applyPayment(f.db,f.order,payment,now,env);assert.equal(f.payments.get(payment.id).status,"REFUNDED");});

test("extra attempt card is a single charge without recurrence; paid subscribers cannot buy Free credits",async()=>{const credit={...input,product:"attempt",plan:"free",billing:"one_time",expectedAmountCents:500,paymentMethod:"card",sandboxCard:{number:"4444444444444444",expiryMonth:"12",expiryYear:"2099",ccv:"123"}};const calls=[],api={post:async(p,b)=>{calls.push([p,b]);return {id:p==="/customers"?"cus_fixture":"pay_fixture"}}};const f=fixture();const order=await svc.createOrder(f.db,user,credit,{env,api,now});assert.equal(order.amountCents,500);assert.equal(order.recurring,false);assert.equal(calls[1][0],"/payments");assert.equal(calls[1][1].value,5);assert.equal(calls[1][1].installmentCount,undefined);const paid={...user,planActive:"PRO",planExpiresAt:new Date("2028-01-01")};await assert.rejects(()=>svc.createOrder(fixture(paid).db,paid,credit,{env,api,now}),{status:409});assert.equal(calls.length,2);});

test("chargeback review freezes unused credit; confirmed reversal restores only same payment; refund retains spent marker",async()=>{const credit={...input,product:"attempt",billing:"one_time",plan:"free",expectedAmountCents:500};const f=fixture();const order=await svc.createOrder(f.db,user,credit,{env,api:mockPix(),now});const payment={id:"pay_fixture",customer:"cus_fixture",billingType:"PIX",externalReference:order.id,value:5,status:"RECEIVED"};await wh.applyPayment(f.db,f.order,payment,now,env);await wh.applyPayment(f.db,f.order,{...payment,status:"CHARGEBACK_REQUESTED"},now,env);assert.equal(f.order.status,"REVIEW");await wh.applyPayment(f.db,f.order,payment,now,env);assert.equal(f.order.status,"CONFIRMED");assert.equal(f.payments.size,1);f.payments.get(payment.id).consumedAttemptId="finished-attempt";await wh.applyPayment(f.db,f.order,{...payment,status:"REFUNDED"},now,env);assert.equal(f.payments.get(payment.id).status,"REFUNDED");assert.equal(f.payments.get(payment.id).consumedAttemptId,"finished-attempt");await wh.applyPayment(f.db,f.order,payment,now,env);assert.equal(f.payments.get(payment.id).status,"REFUNDED");assert.equal(f.student.planActive,"FREE");});

test("all active personal accounts may purchase when sandbox-wide access is configured",async()=>{
 const wide={...env,ASAAS_SANDBOX_ALL_ACCOUNTS:"true",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:""};
 assert.equal(provider.config("new-user",wide).enabled,true);
 assert.equal(provider.config(null,wide).enabled,false);
 assert.equal(provider.config("",wide).enabled,false);
 assert.equal(provider.config("new-user",{...wide,ASAAS_ENV:"production"}).enabled,false);
 assert.equal(provider.config("new-user",{...wide,ASAAS_WEBHOOK_READY:"false"}).enabled,false);
 assert.equal(provider.config("new-user",{...wide,ASAAS_SANDBOX_ALL_ACCOUNTS:"false"}).enabled,false);
 const fresh={...user,id:"new-user"};
 const order=await svc.createOrder(fixture(fresh).db,fresh,input,{env:wide,api:mockPix(),now});
 assert.equal(order.status,"OPEN");
 for(const actor of [{...fresh,status:"SUSPENDED"},{...fresh,accountScope:"SCHOOL:school"},{...fresh,role:"ADMIN"}]){
  await assert.rejects(()=>svc.createOrder(fixture(actor).db,actor,input,{env:wide,api:mockPix(),now}),{status:403});
 }
});


test("failed webhook events cannot starve later queue entries",async()=>{
 const rows=Array.from({length:30},(_,i)=>({id:"evt-poison-"+i,event:"queued:"+JSON.stringify({id:"evt-poison-"+i,event:"PAYMENT_RECEIVED",payment:{id:"pay_poison_"+i}}),processedAt:new Date("2026-01-01")}));
 const validEvent={id:"evt-new-valid",event:"queued:"+JSON.stringify({id:"evt-new-valid",event:"UNRELATED_EVENT"}),processedAt:new Date("2026-02-01")};rows.push(validEvent);
 const db={asaasWebhookEvent:{findMany:async q=>rows.filter(r=>r.event.startsWith(q.where.event.startsWith)).sort((a,b)=>+a.processedAt-+b.processedAt).slice(0,q.take),findUnique:async q=>rows.find(r=>r.id===q.where.id)||null,updateMany:async q=>{const r=rows.find(r=>r.id===q.where.id&&r.event===q.where.event);if(!r)return {count:0};Object.assign(r,q.data);return {count:1}},update:async q=>{const r=rows.find(r=>r.id===q.where.id);Object.assign(r,q.data);return r}},$transaction:fn=>fn(db)};
 const api={get:async()=>{throw Object.assign(Error("fixture mismatch"),{status:409});}};
 await wh.drainWebhookQueue(db,{api,env});assert.ok(validEvent.event.startsWith("queued:"));assert.equal(rows.filter(r=>r.event.startsWith("queued:")).length,31);
 await wh.drainWebhookQueue(db,{api,env});assert.equal(validEvent.event,"UNRELATED_EVENT");assert.equal(rows.filter(r=>r.event.startsWith("queued:")).length,30);
});
