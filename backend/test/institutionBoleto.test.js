const test=require("node:test"),assert=require("node:assert/strict");
const svc=require("../src/services/InstitutionBoletoService");
const renewal=require("../src/services/InstitutionRenewalService");
const now=new Date("2027-01-15T12:00:00Z"),dueDate="2027-01-16";
const env={ASAAS_ENV:"sandbox",ASAAS_API_KEY:"$aact_hmlg_fixture",ASAAS_WEBHOOK_TOKEN:"fixture-webhook-token-123456789012345",ASAAS_WEBHOOK_READY:"true",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"school"};
const admin={studentId:"admin",role:"ADMIN",roles:["ADMIN"],active:true},sales={...admin,role:"SALES",roles:["SALES"]},member={id:"master",institutionId:"school",role:"ADMIN",active:true};
const proposal={moduleIds:["simulados"],seatLimit:10,billingCycle:"annual",pricingMode:"FIXED_ANNUAL",pricePerStudentCents:null,fixedAnnualCents:120000,discountBasisPoints:null,discountCents:null,totalCents:120000};
function fixture({lostPayment=false,lostCustomer=false,sourceType="INITIAL",proof=false}={}){
 const profile={institutionId:"school",cnpj:"11222333000181",createdAt:new Date("2027-01-01"),institution:{id:"school",name:"School",role:"INSTITUTION",status:"ACTIVE",deletedAt:null,createdAt:new Date("2027-01-01")},planStatus:sourceType==="INITIAL"?"PROPOSED":"ACTIVE",planStartsAt:sourceType==="INITIAL"?null:new Date("2026-01-25"),planEndsAt:sourceType==="INITIAL"?null:new Date("2027-01-25"),billingCycle:"annual",seatLimit:10,moduleIds:["simulados"],pricePerStudentCents:1200,trialStartsAt:null,trialEndsAt:null};
 let state={profile,row:{id:"renew",institutionId:"school",sourceType,...renewal.source(profile,sourceType,now),status:"AWAITING_PAYMENT",acceptedAt:now,proposal,updatedAt:new Date(now),documents:[{kind:"CONTRACT"},{kind:"PAYMENT_INSTRUCTIONS"},...(proof?[{kind:"PAYMENT_PROOF"}]:[])]},customer:null,boleto:null,audits:[],events:new Map()};
 const clone=v=>structuredClone(v),eq=(a,b)=>a instanceof Date||b instanceof Date?+new Date(a)===+new Date(b):a===b;
 const matches=(r,w)=>r&&Object.entries(w||{}).every(([k,v])=>k==="OR"?v.some(x=>matches(r,x)):v&&typeof v==="object"&&!(v instanceof Date)?v.in?v.in.includes(r[k]):v.not!==undefined?!eq(r[k],v.not):v.lte?+r[k]<=+v.lte:true:eq(r[k],v));
 const row=()=>clone({...state.row,profile:state.profile});
 const model=(key,create)=>({findUnique:async({where})=>matches(state[key],where)?clone(state[key]):null,findFirst:async({where})=>matches(state[key],where)?clone(state[key]):null,create:async({data})=>{assert.equal(state[key],null);state[key]={...clone(data),status:"CREATING",createdAt:now,updatedAt:now,...create};return clone(state[key]);},updateMany:async({where,data})=>{if(!matches(state[key],where))return {count:0};Object.assign(state[key],clone(data));return {count:1};}});
 const tx={asaasWebhookEvent:{findUnique:async({where})=>clone(state.events.get(where.id)||null),create:async({data})=>{state.events.set(data.id,clone(data));return data;},update:async({where,data})=>{Object.assign(state.events.get(where.id),clone(data));return state.events.get(where.id);}},institutionBoleto:model("boleto",{providerPaymentId:null,paidAt:null}),institutionBoletoCustomer:model("customer",{providerCustomerId:null}),
 institutionProfile:{findUnique:async({where})=>where.institutionId==="school"?clone(state.profile):null,updateMany:async({where,data})=>{if(!matches(state.profile,where))return {count:0};Object.assign(state.profile,data);return {count:1};}},
 institutionRenewal:{findFirst:async({where})=>matches(state.row,where)?row():null,updateMany:async({where,data})=>{if(!matches(state.row,where))return {count:0};Object.assign(state.row,clone(data));state.row.updatedAt=new Date(+state.row.updatedAt+1);return {count:1};}},
 staffAudit:{create:async({data})=>state.audits.push(clone(data))}};
 const db={...tx,$transaction:async work=>{const before=clone(state);try{return await work(tx);}catch(e){state=before;throw e;}}};
 const calls=[];let customer=null,payment=null;
 const api={get:async path=>{calls.push(["GET",path]);if(path.startsWith("/customers?"))return {data:customer?[clone(customer)]:[],totalCount:customer?1:0,hasMore:false};if(path.startsWith("/customers/"))return clone(customer);if(path.includes("/identificationField"))return {identificationField:"1".repeat(47)};if(path.startsWith("/payments?"))return {data:payment?[clone(payment)]:[],totalCount:payment?1:0,hasMore:false};if(path.startsWith("/payments/"))return clone(payment);throw Error(path);},post:async(path,body)=>{calls.push(["POST",path,body]);if(path==="/customers"){customer={id:"cus_fixture",...body};if(lostCustomer)throw Error("lost");return clone(customer);}if(path==="/payments"){payment={id:"pay_fixture",status:"PENDING",bankSlipUrl:"https://sandbox.asaas.com/b/pdf/fixture",...body};if(lostPayment)throw Error("lost");return clone(payment);}throw Error(path);}};
 return {db,api,calls,get state(){return state},get payment(){return payment},get customer(){return customer}};
}
const create=f=>svc.createBoleto(f.db,admin,"renew",{confirmed:true,dueDate},{env,api:f.api,now});
test("initial approved proposal only, deterministic institutional customer and boleto; no payment activation before confirmed event",async()=>{
 const f=fixture(),result=await create(f);
 assert.equal(result.boleto.status,"PENDING");assert.equal(result.boleto.amountCents,120000);assert.equal(result.boleto.identificationField.length,47);assert.equal(f.state.row.status,"AWAITING_PAYMENT");
 assert.equal(f.customer.notificationDisabled,true);assert.equal(f.customer.cpfCnpj,"11222333000181");assert.equal(f.customer.externalReference,svc.customerRef("school"));assert.equal(f.payment.externalReference,svc.paymentRef("renew"));assert.equal(f.payment.value,1200);
 assert.equal(JSON.stringify(result).includes("cus_fixture"),false);
 await create(f);assert.equal(f.calls.filter(c=>c[0]==="POST"&&c[1]==="/payments").length,1);
 await assert.rejects(()=>renewal.confirmPayment(f.db,admin,"renew",{confirmed:true,amountCents:120000,reference:"manual-proof"},now),{status:409});
 await assert.rejects(()=>svc.boletoPublic(f.db,{...member,institutionId:"other"},"renew",{tenant:true,env}),{status:404});
 f.payment.status="RECEIVED";
 assert.equal((await svc.gatewayConfirmation(f.db,f.payment,{env,api:f.api,now,eventType:"PAYMENT_CONFIRMED"})).handled,true);assert.equal(f.state.row.status,"AWAITING_PAYMENT");
 assert.equal((await svc.gatewayConfirmation(f.db,f.payment,{env,api:f.api,now})).handled,true);assert.equal(f.state.row.status,"ACTIVE");assert.equal(f.state.profile.fixedAnnualCents,120000);assert.equal(f.state.row.paymentSource,"ASAAS_SANDBOX_BOLETO");
 await svc.gatewayConfirmation(f.db,f.payment,{env,api:f.api,now});assert.equal(f.state.audits.filter(a=>a.action==="INSTITUTION_RENEWAL_BOLETO_RECEIVED").length,1);
});
test("lost payment response never posts again; external reference read-only reconciliation and exact value",async()=>{
 const f=fixture({lostPayment:true});assert.equal((await create(f)).boleto.status,"UNCERTAIN");await create(f);assert.equal(f.calls.filter(c=>c[0]==="POST"&&c[1]==="/payments").length,1);
 f.payment.value=1000;f.payment.status="RECEIVED";
 await assert.rejects(()=>svc.reconcileBoleto(f.db,admin,"renew",{env,api:f.api,now}),{status:409});assert.equal(f.state.row.status,"AWAITING_PAYMENT");
 f.payment.value=1200;assert.equal((await svc.reconcileBoleto(f.db,admin,"renew",{env,api:f.api,now})).boleto.status,"PAID");assert.equal(f.state.row.status,"ACTIVE");
 assert.equal(f.calls.filter(c=>c[0]==="POST"&&c[1]==="/payments").length,1);
});
test("lost customer response reconciles by exact external reference before one payment; no repeat customer POST",async()=>{
 const f=fixture({lostCustomer:true});await assert.rejects(()=>create(f),{status:409});assert.equal(f.state.boleto,null);
 assert.equal((await create(f)).boleto.status,"PENDING");
 assert.equal(f.calls.filter(c=>c[0]==="POST"&&c[1]==="/customers").length,1);
 assert.equal(f.calls.filter(c=>c[0]==="POST"&&c[1]==="/payments").length,1);
});
test("staff role, sandbox, manual evidence, CNPJ/date, link and digit line fail closed",async()=>{
 const f=fixture();await assert.rejects(()=>svc.createBoleto(f.db,sales,"renew",{confirmed:true,dueDate},{env,api:f.api,now}),{status:403});
 await assert.rejects(()=>svc.createBoleto(f.db,admin,"renew",{confirmed:true,dueDate},{env:{...env,ASAAS_ENV:"production"},api:f.api,now}),{status:403});assert.equal(f.calls.length,0);
 const m=fixture({proof:true});await assert.rejects(()=>create(m),{status:409});assert.equal(m.calls.length,0);
 assert.throws(()=>svc.cnpjValue("12345678901234"));assert.throws(()=>svc.dueValue("2027-01-14",now));assert.equal(svc.bankSlipUrl("https://www.asaas.com/b/pdf/x"),null);assert.equal(svc.digitLine("1".repeat(48)),null);
 await assert.rejects(()=>svc.gatewayConfirmation(f.db,{id:"pay_fake"},{env,api:{get:async()=>({id:"pay_fake",externalReference:svc.paymentRef("missing")})},now}),{status:409});
});
test("annual early payment schedules term and does not replace active entitlement",async()=>{
 const f=fixture({sourceType:"ANNUAL"});await create(f);f.payment.status="RECEIVED";
 await svc.gatewayConfirmation(f.db,f.payment,{env,api:f.api,now});assert.equal(f.state.row.status,"PAID_SCHEDULED");assert.equal(f.state.profile.pricePerStudentCents,1200);
 assert.equal(await renewal.activateDueRenewal(f.db,"school",new Date("2027-01-25")),true);
 assert.equal(f.state.profile.fixedAnnualCents,120000);assert.equal(f.state.row.status,"ACTIVE");
});
test("actual Asaas webhook processor re-GETs institutional payment, blocks mismatched amount and activates once",async()=>{
 const f=fixture();await create(f);
 const wh=require("../src/services/AsaasWebhookService");
 const event={id:"evt_boleto_received",event:"PAYMENT_RECEIVED",payment:{id:"pay_fixture",value:1200,externalReference:svc.paymentRef("renew")}};
 f.payment.status="RECEIVED";f.payment.value=1199;
 await assert.rejects(()=>wh.webhook(f.db,event,{env,api:f.api,now}),{status:409});assert.equal(f.state.row.status,"AWAITING_PAYMENT");assert.equal(f.state.events.size,0);
 f.payment.value=1200;assert.deepEqual(await wh.webhook(f.db,{...event,payment:{...event.payment,value:1}},{env,api:f.api,now}),{ok:true});
 assert.equal(f.state.row.status,"ACTIVE");assert.equal(f.state.events.get(event.id).event,"PAYMENT_RECEIVED");
 assert.deepEqual(await wh.webhook(f.db,event,{env,api:f.api,now}),{ok:true,duplicate:true});
 assert.equal(f.state.audits.filter(x=>x.action==="INSTITUTION_RENEWAL_BOLETO_RECEIVED").length,1);
 assert.equal(f.calls.filter(c=>c[0]==="GET"&&c[1]==="/payments/pay_fixture").length,2);
});
test("actual webhook route rejects incorrect token before any model or gateway call",async()=>{
 const original=Object.fromEntries(Object.keys(env).map(k=>[k,process.env[k]]));
 // Load router with gateway process disabled, so its interval is never started.
 process.env.ASAAS_ENV="test-disabled";
 const router=require("../src/routes/AsaasRoute"),hook=router.stack.find(l=>l.route?.path==="/webhook").route.stack.at(-1).handle;
 try{Object.assign(process.env,env);let status;await hook({get:()=> "wrong-fixture-token"},{status:n=>{status=n;return {json(){}};}},()=>assert.fail("must not reach DB"));assert.equal(status,401);}
 finally{for(const [k,v] of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});test("initial proposed dates do not block the actual payment-gated workflow; reversal blocks scheduled activation",async()=>{
 const f=fixture(),p=f.state.profile;
 p.planStartsAt=new Date("2027-01-01");p.planEndsAt=new Date("2028-01-01");
 assert.ok(renewal.source(p,"INITIAL",now));
 const g=fixture({sourceType:"ANNUAL"});await create(g);g.payment.status="RECEIVED";
 await svc.gatewayConfirmation(g.db,g.payment,{env,api:g.api,now});
 assert.equal(g.state.row.status,"PAID_SCHEDULED");
 g.payment.status="REFUNDED";
 await svc.gatewayConfirmation(g.db,g.payment,{env,api:g.api,now,eventType:"PAYMENT_REFUNDED"});
 assert.equal(g.state.boleto.status,"REVIEW");
 assert.equal(await renewal.activateDueRenewal(g.db,"school",new Date("2027-01-25")),false);
 assert.equal(g.state.profile.pricePerStudentCents,1200);
});
