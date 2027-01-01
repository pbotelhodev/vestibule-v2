const {test}=require("node:test");
const assert=require("node:assert/strict");
const svc=require("../src/services/StaffGatewayRefundService");
const {reconcileInvoice}=require("../src/services/StaffFinanceService");
const admin={studentId:"admin",active:true,roles:["ADMIN"]};
const env={ASAAS_ENV:"sandbox",ASAAS_API_KEY:"$aact_hmlg_fixture",ASAAS_WEBHOOK_TOKEN:"fixture-webhook-token-long-enough",ASAAS_WEBHOOK_READY:"true",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"student"};
const now=new Date("2027-01-01T12:00:00.000Z");
const start=new Date("2026-12-25T12:00:00.000Z");
const end=new Date("2027-12-25T12:00:00.000Z");
function fixture({group=false,recurring=false,newer=false}={}){
 let order={id:"order_fixture",accountId:"student",plan:"PRO",billing:recurring?"monthly":"annual",paymentMethod:group||recurring?"card":"pix",amountCents:24900,customerId:"cus_fixture",providerPaymentId:"pay_fixture",providerInstallmentId:group?"ins_fixture":null,providerSubscriptionId:recurring?"sub_fixture":null,installmentCount:group?2:1,recurring,recurrenceStatus:recurring?"ACTIVE":null,status:"CONFIRMED"};
 let invoice={id:"inv_fixture",paymentRef:"asaas-sandbox:"+(group?"ins_fixture":"pay_fixture"),accountId:"student",description:"Vestibule PRO",amountCents:24900,status:"CONFIRMED",billing:order.billing,paymentMethod:order.paymentMethod,paidAt:start,updatedAt:start};
 let record={id:group?"ins_fixture":"pay_fixture",orderId:order.id,amountCents:24900,status:"CONFIRMED",paidAt:start,termStart:start,termEnd:end,previousTerm:{planActive:"FREE"}};
 let student={id:"student",role:"STUDENT",planActive:"PRO",planStartedAt:start,planExpiresAt:end,planPaidCents:24900};
 if(newer)student={...student,planStartedAt:new Date(+start+1000),planExpiresAt:new Date(+end+1000)};
 let couponStatus="CONFIRMED",request=null;
 const audit=[],locks=new Map(),calls=[];
 const db={
  $transaction:fn=>fn(db),
  billingInvoice:{
   findUnique:async({where})=>where.id===invoice.id||where.paymentRef===invoice.paymentRef?{...invoice}:null,
   update:async({data})=>{invoice={...invoice,...data};return invoice;},
  },
  asaasPayment:{
   findUnique:async({where,include})=>where.id===record.id?{...record,...(include?.order?{order:{...order}}:{})}:null,
   findFirst:async query=>newer&&query.where.status==="CONFIRMED"?{id:"newer"}:null,
   update:async({data})=>{record={...record,...data};return record;},
  },
  asaasOrder:{update:async({data})=>{order={...order,...data};return order;}},
  student:{updateMany:async({where,data})=>{if(where.planActive!==student.planActive||+where.planStartedAt!==+student.planStartedAt||+where.planExpiresAt!==+student.planExpiresAt||where.planPaidCents!==student.planPaidCents)return {count:0};student={...student,...data};return {count:1};}},
  couponRedemption:{updateMany:async({where,data})=>{if(where.paymentRef===invoice.paymentRef&&couponStatus===where.status){couponStatus=data.status;return {count:1};}return {count:0};}},
  refundRequest:{findUnique:async()=>request},
  staffAudit:{
   findUnique:async({where})=>locks.get(where.id)||null,
   create:async({data})=>{if(data.id){if(locks.has(data.id))throw Object.assign(Error("duplicate"),{code:"P2002"});locks.set(data.id,data);}audit.push(data);return data;},
  },
 };
 let paymentStatus="RECEIVED",afterPost="REFUNDED",postError=null,mismatch=false,refunds=[];
 const payment={id:"pay_fixture",customer:order.customerId,value:249,billingType:order.paymentMethod==="card"?"CREDIT_CARD":"PIX",externalReference:order.id,...(recurring?{subscription:"sub_fixture"}:{})};
 const api={
  async get(path){calls.push(["GET",path]);
   if(path.startsWith("/subscriptions/"))return {id:"sub_fixture",customer:order.customerId,status:"ACTIVE"};
   if(group&&path.startsWith("/installments/"))return {data:["pay_one","pay_two"].map(id=>({...payment,id,installment:order.providerInstallmentId,value:mismatch?1:124.5,status:paymentStatus,refunds})),hasMore:false};
   if(path==="/payments/pay_fixture")return {...payment,customer:mismatch?"wrong":payment.customer,status:paymentStatus,refunds};
   throw Error("unexpected GET "+path);
  },
  async post(path,body){calls.push(["POST",path,body]);if(postError)throw postError;paymentStatus=afterPost;return {status:afterPost};},
  async delete(path){calls.push(["DELETE",path]);return {deleted:true};}
 };
 const payload={confirmed:true,amountCents:24900,expectedUpdatedAt:start.toISOString(),reason:"Reembolso solicitado pelo cliente."};
 return {db,api,audit,calls,payload,get invoice(){return invoice;},get student(){return student;},get order(){return order;},get couponStatus(){return couponStatus;},set request(v){request=v;},set postError(v){postError=v;},set afterPost(v){afterPost=v;},set status(v){paymentStatus=v;},set mismatch(v){mismatch=v;},set refunds(v){refunds=v;},requestRefund(staff=admin,input=payload,options={}){return svc.requestRefund(db,staff,invoice.id,input,{env,api,now,...options});},checkRefund(){return svc.checkRefund(db,admin,invoice.id,{env,api,now});}};
}
test("gateway reembolso exige administrador, confirmação, valor e versão corretos e decisão aprovada",async()=>{
 const f=fixture();
 for(const role of ["SALES","AFFILIATE","CONTENT"])await assert.rejects(f.requestRefund({...admin,roles:[role]}),{status:403});
 await assert.rejects(f.requestRefund(admin,{...f.payload,confirmed:false}),{status:400});
 await assert.rejects(f.requestRefund(admin,{...f.payload,amountCents:1}),{status:409});
 await assert.rejects(f.requestRefund(admin,{...f.payload,expectedUpdatedAt:now.toISOString()}),{status:409});
 f.request={status:"REQUESTED"};await assert.rejects(f.requestRefund(),{status:409});
 f.request={status:"REJECTED"};await assert.rejects(f.requestRefund(),{status:409});
 assert.equal(f.calls.length,0);
 f.request={status:"APPROVED"};f.mismatch=true;await assert.rejects(f.requestRefund(),{status:409});assert.equal(f.calls.filter(c=>c[0]==="POST").length,0);
});
test("estorno integral confirmado altera fatura, plano e comissão apenas uma vez",async()=>{
 const f=fixture();
 assert.equal((await f.requestRefund()).status,"REFUNDED");
 assert.equal(f.invoice.status,"REFUNDED");
 assert.equal(f.student.planActive,"FREE");
 assert.equal(f.couponStatus,"REFUNDED");
 assert.deepEqual(f.calls.filter(c=>c[0]==="POST"),[["POST","/payments/pay_fixture/refund",{}]]);
 assert.equal((await f.requestRefund()).status,"REFUNDED");
 assert.equal((await f.checkRefund()).status,"REFUNDED");
 assert.equal(f.audit.filter(a=>a.action==="GATEWAY_REFUND_REQUESTED").length,1);
 assert.equal(f.audit.filter(a=>a.action==="GATEWAY_REFUND_CONFIRMED").length,1);
 assert.equal(f.calls.filter(c=>c[0]==="POST").length,1);
});
test("solicitação em processamento não altera plano até confirmação",async()=>{
 const f=fixture();f.afterPost="REFUND_IN_PROGRESS";
 assert.equal((await f.requestRefund()).status,"PROCESSING");
 assert.equal(f.invoice.status,"CONFIRMED");assert.equal(f.student.planActive,"PRO");assert.equal(f.couponStatus,"CONFIRMED");
 assert.equal((await f.requestRefund()).status,"PROCESSING");assert.equal(f.calls.filter(c=>c[0]==="POST").length,1);
 f.status="REFUNDED";assert.equal((await f.checkRefund()).status,"REFUNDED");assert.equal(f.student.planActive,"FREE");assert.equal(f.couponStatus,"REFUNDED");
});
test("timeout de envio não dispara segunda devolução; reconciliação por consulta",async()=>{
 const f=fixture();f.postError=Object.assign(Error("timeout"),{status:502});
 assert.equal((await f.requestRefund()).status,"UNCONFIRMED");
 assert.equal(f.invoice.status,"CONFIRMED");assert.equal((await f.requestRefund()).status,"UNCONFIRMED");assert.equal(f.calls.filter(c=>c[0]==="POST").length,1);
 f.status="REFUNDED";assert.equal((await f.checkRefund()).status,"REFUNDED");
});
test("parcelamento integral usa referência do grupo, não parcela individual",async()=>{
 const f=fixture({group:true});assert.equal((await f.requestRefund()).status,"REFUNDED");
 assert.deepEqual(f.calls.filter(c=>c[0]==="POST"),[["POST","/installments/ins_fixture/refund",{}]]);
 assert.equal(f.invoice.status,"REFUNDED");
});
test("devolução da compra recorrente atual encerra renovação e preserva termo mais recente",async()=>{
 const f=fixture({recurring:true});
 assert.equal((await f.requestRefund()).status,"REFUNDED");
 assert.equal(f.order.recurrenceStatus,"CANCELED");
 assert.deepEqual(f.calls.filter(c=>c[0]==="DELETE"),[["DELETE","/subscriptions/sub_fixture"]]);
 const old=fixture({recurring:true,newer:true});
 assert.equal((await old.requestRefund()).status,"REFUNDED");
 assert.equal(old.order.recurrenceStatus,"ACTIVE");assert.equal(old.student.planActive,"PRO");
 assert.equal(old.calls.filter(c=>c[0]==="DELETE").length,0);
});
test("financeiro não marca manualmente pagamentos do gateway como devolvidos",async()=>{
 const f=fixture();
 await assert.rejects(reconcileInvoice(f.db,admin,f.invoice.id,{action:"refund",verified:true,reference:"external",reason:"Manual",expectedUpdatedAt:start.toISOString()},now),{status:409});
 assert.equal(f.invoice.status,"CONFIRMED");
});

test("duas confirmações simultâneas não enviam a devolução duas vezes",async()=>{
 const f=fixture();f.afterPost="REFUND_IN_PROGRESS";
 const results=await Promise.all([f.requestRefund(),f.requestRefund()]);
 assert.equal(f.calls.filter(c=>c[0]==="POST").length,1);
 assert.equal(f.audit.filter(a=>a.action==="GATEWAY_REFUND_REQUESTED").length,1);
 assert.ok(results.every(r=>["PROCESSING","UNCONFIRMED"].includes(r.status)));
});
test("pending critical authorization is visible, preserves access and prevents duplicate refunds",async()=>{
 for(const group of [false,true]){const f=fixture({group});f.refunds=[{status:"AWAITING_CRITICAL_ACTION_AUTHORIZATION",value:249}];
  const result=await f.checkRefund();assert.equal(result.status,"PROCESSING");assert.match(result.message,/autorização de segurança/);
  assert.equal((await f.requestRefund()).status,"PROCESSING");assert.equal(f.calls.filter(c=>c[0]==="POST").length,0);assert.equal(f.invoice.status,"CONFIRMED");assert.equal(f.student.planActive,"PRO");}
});
 test("an existing completed partial or unknown refund requires review rather than another request",async()=>{
 for(const status of ["DONE","UNRECOGNIZED"]){const f=fixture();f.refunds=[{status,value:5}];assert.equal((await f.requestRefund()).status,"REVIEW");assert.equal(f.calls.filter(c=>c[0]==="POST").length,0);assert.equal(f.invoice.status,"CONFIRMED");}
});
