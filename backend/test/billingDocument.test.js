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
test("manual Pro has zero credit only without confirmed invoices",async()=>{
 const student={id:"a",planActive:"PRO",planExpiresAt:null,planStartedAt:null,planPaidCents:null};
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>0}},student),0);
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>1}},student),null);
});
