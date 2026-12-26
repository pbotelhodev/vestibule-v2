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
test("early monthly plus annual Pro renewals use both actual paid amounts",async()=>{
 const first={planActive:"PRO",planStartedAt:"2027-01-01T12:00:00.000Z",planExpiresAt:"2027-02-01T12:00:00.000Z",planPaidCents:2365};
 const student={id:"a",planActive:"PRO",planStartedAt:new Date("2027-01-15T12:00:00.000Z"),planExpiresAt:new Date("2028-02-01T12:00:00.000Z"),planPaidCents:23655};
 const rows=[
  {term:first,status:"CONFIRMED",order:{status:"CONFIRMED",billing:"monthly"},previousTerm:{planActive:"FREE"}},
  {term:student,status:"CONFIRMED",order:{status:"CONFIRMED",billing:"annual"},previousTerm:first}
 ];
 const db={asaasPayment:{findMany:async({where})=>{
  assert.equal(where.order.accountId,"a");
  return rows.filter(r=>+new Date(r.term.planStartedAt)===+where.termStart&&+new Date(r.term.planExpiresAt)===+where.termEnd&&r.term.planPaidCents===where.amountCents);
 }}};
 const time=new Date("2027-01-20T12:00:00.000Z");
 assert.equal(await resolveUpgradeCredit(db,student,time),23655+Math.round(2365*12/31));
 assert.equal(await resolveUpgradeCredit(db,student,new Date("2027-02-01T12:00:00.000Z")),23655);
 assert.equal(await resolveUpgradeCredit(db,student,new Date("2027-08-01T12:00:00.000Z")),Math.round(23655*184/365));
 rows[0].status="REFUNDED";assert.equal(await resolveUpgradeCredit(db,student,time),null);
 rows[0].status="CONFIRMED";rows[0].order.status="REVIEW";assert.equal(await resolveUpgradeCredit(db,student,time),null);
 rows.shift();assert.equal(await resolveUpgradeCredit(db,student,time),null);
 rows.length=0;assert.equal(await resolveUpgradeCredit(db,student,time),null);
});
test("single verified Pro payment gets only unused credit",async()=>{
 const student={id:"a",planActive:"PRO",planStartedAt:new Date("2027-01-01T12:00:00Z"),planExpiresAt:new Date("2028-01-01T12:00:00Z"),planPaidCents:24900};
 const row={status:"CONFIRMED",order:{status:"CONFIRMED",billing:"annual"},previousTerm:{planActive:"FREE"}};
 const db={asaasPayment:{findMany:async()=>[row]}},time=new Date("2027-01-01T12:00:00Z");
 assert.equal(await resolveUpgradeCredit(db,student,time),24900);
 row.status="REFUNDED";assert.equal(await resolveUpgradeCredit(db,student,time),null);
 row.status="CONFIRMED";assert.equal(await resolveUpgradeCredit({asaasPayment:{findMany:async()=>[row,row]}},student,time),null);
});

test("manual Pro has zero credit only without confirmed invoices",async()=>{
 const student={id:"a",planActive:"PRO",planExpiresAt:null,planStartedAt:null,planPaidCents:null};
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>0}},student),0);
 assert.equal(await resolveUpgradeCredit({billingInvoice:{count:async()=>1}},student),null);
});
