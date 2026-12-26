const test=require("node:test");
const assert=require("node:assert/strict");
const b=require("../src/services/StudentBillingDocumentService");
const {resolveUpgradeCredit}=require("../src/services/UpgradeCreditService");
const env={ASAAS_ENV:"sandbox",ASAAS_SANDBOX_TEST_ACCOUNT_IDS:"a,b",BILLING_CPF_KEY:Buffer.alloc(32,7).toString("base64")};
const user={id:"a",accountScope:"PERSONAL",role:"STUDENT",status:"ACTIVE"};
test("CPF is consented, encrypted, masked, scoped and removable",async()=>{
 const rows=new Map(),k=x=>x.studentId+"|"+x.environment;
 const db={studentBillingDocument:{findUnique:async q=>rows.get(k(q.where.studentId_environment)),upsert:async q=>rows.set(k(q.create),q.create),deleteMany:async q=>rows.delete(k(q.where))}};
 await assert.rejects(()=>b.saveOwn(db,user,{cpf:"52998224725"},env),{status:400});
 const saved=await b.saveOwn(db,user,{cpf:"52998224725",consent:true},env);
 assert.equal(saved.maskedCpf,"***.***.*47-25");assert.ok(!JSON.stringify([...rows.values()]).includes("52998224725"));
 assert.equal(await b.getForPayment(db,user,env),"52998224725");
 assert.equal((await b.getOwn(db,{...user,id:"b"},env)).saved,false);
 assert.equal((await b.getOwn(db,user,{...env,ASAAS_ENV:"production"})).saved,false);
 await assert.rejects(()=>b.getForPayment(db,user,{...env,BILLING_CPF_KEY:Buffer.alloc(32,8).toString("base64")}),{status:409});
 assert.equal((await b.removeOwn(db,user,env)).saved,false);
});
test("early stacked Pro renewals require manual credit validation before charging an upgrade",async()=>{
 const time=new Date("2027-01-20T12:00:00.000Z");
 const student={id:"a",planActive:"PRO",planStartedAt:new Date("2027-01-15T12:00:00.000Z"),planExpiresAt:new Date("2028-02-01T12:00:00.000Z"),planPaidCents:24900};
 const db={asaasPayment:{findFirst:async({where})=>{
  assert.equal(where.order.accountId,"a");
  return {previousTerm:{planActive:"PRO",planExpiresAt:"2027-02-01T12:00:00.000Z",planPaidCents:2490}};
 }}};
 assert.equal(await resolveUpgradeCredit(db,student,time),null);
 const single={...student,planExpiresAt:new Date("2028-01-15T12:00:00.000Z")};
 assert.ok(await resolveUpgradeCredit({asaasPayment:{findFirst:async()=>({previousTerm:{planActive:"FREE",planExpiresAt:null}})}},single,time)>0);
});
test("manual Pro has zero credit only without confirmed invoices",async()=>{
 const student={id:"a",planActive:"PRO",planExpiresAt:null,planStartedAt:null,planPaidCents:null};
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>0}},student),0);
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>1}},student),null);
});
