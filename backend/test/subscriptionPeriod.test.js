const test = require("node:test");
const assert = require("node:assert/strict");
const { subscriptionPeriod, effectivePlan, planUpgradeCreditCents, subscriptionBilling } = require("../src/services/subscriptionPeriod");
const now = new Date("2026-12-24T03:00:00.000Z");
const day = 86400000;

test("manually assigned plans without confirmed dates remain active, not invented", () => {
  assert.deepEqual(subscriptionPeriod({planActive:"PRO"},now), {planActive:"pro",planExpiresAt:null,planDaysRemaining:null});
  assert.equal(subscriptionPeriod({planActive:"FREE",planExpiresAt:new Date(now.getTime()+day)},now).planDaysRemaining,null);
});

test("a paid plan exposes remaining days using the server clock", () => {
  const expiry = new Date(now.getTime()+30*day);
  assert.deepEqual(subscriptionPeriod({planActive:"PREMIUM",planExpiresAt:expiry},now), {planActive:"premium",planExpiresAt:expiry,planDaysRemaining:30});
  assert.equal(subscriptionPeriod({planActive:"PRO",planExpiresAt:new Date(now.getTime()+1)},now).planDaysRemaining,1);
  assert.equal(subscriptionPeriod({planActive:"PRO",planExpiresAt:new Date(now.getTime()+31*day)},now).planDaysRemaining,31);
});

test("paid access ends at its confirmed expiry without changing stored history", () => {
  const student={planActive:"PRO",planExpiresAt:now};
  assert.equal(effectivePlan(student,now),"free");
  assert.equal(subscriptionPeriod(student,now).planDaysRemaining,0);
  assert.equal(student.planActive,"PRO");
  assert.equal(effectivePlan({planActive:"PREMIUM",planExpiresAt:new Date(now.getTime()-1)},now),"free");
  assert.equal(effectivePlan({planActive:"PREMIUM",planExpiresAt:"invalid"},now),"free");
});
test("upgrade credit is prorated from the actual paid period, not the list price", () => {
  const s={planActive:"PRO",planStartedAt:new Date(now.getTime()-15*day),planExpiresAt:new Date(now.getTime()+15*day),planPaidCents:2490};
  assert.equal(planUpgradeCreditCents(s,now),1245);
  assert.equal(planUpgradeCreditCents({...s,planPaidCents:1000},now),500);
  assert.equal(planUpgradeCreditCents({...s,planPaidCents:null},now),null);
  assert.equal(planUpgradeCreditCents({...s,planStartedAt:null},now),null);
  assert.equal(planUpgradeCreditCents({...s,planActive:"PREMIUM"},now),null);
  assert.equal(planUpgradeCreditCents({...s,planExpiresAt:now},now),null);
});
test("subscription billing follows full contract dates, not remaining days",()=>{
  const end = new Date(now.getTime()+5*day);
  const student = {planActive:"PRO",planExpiresAt:end};
  assert.equal(subscriptionBilling({...student,planStartedAt:new Date(end.getTime()-31*day)},[],now),"monthly");
  assert.equal(subscriptionBilling({...student,planStartedAt:new Date(end.getTime()-365*day)},[],now),"annual");
  assert.equal(subscriptionBilling({...student,planStartedAt:new Date(end.getTime()-80*day)},[],now),null);
  assert.equal(subscriptionBilling({...student,planActive:"FREE"},[],now),null);
});
test("legacy invoices must identify the actual current term; ignore refunds, pending and unrelated history",()=>{
  const end = new Date(now.getTime()+25*day);
  const s={planActive:"PREMIUM",planExpiresAt:end};
  const invoice={status:"CONFIRMED",billing:"monthly",paidAt:new Date(end.getTime()-30*day)};
  const historical={status:"CONFIRMED",billing:"annual",paidAt:new Date(end.getTime()-700*day)};
  assert.equal(subscriptionBilling(s,[invoice,historical],now),"monthly");
  assert.equal(subscriptionBilling(s,[{...invoice,status:"REFUNDED"},historical],now),null);
  assert.equal(subscriptionBilling(s,[{...invoice,status:"PENDING"}],now),null);
  assert.equal(subscriptionBilling(s,[{...invoice,billing:"annual"}],now),null);
  const annual={status:"CONFIRMED",billing:"annual",paidAt:new Date(end.getTime()-365*day)};
  assert.equal(subscriptionBilling(s,[annual],now),"annual");
  assert.equal(subscriptionBilling(s,[annual,invoice],now),null);
});

test("confirmed invoice identifies an extended monthly contract",()=>{
  const s={planActive:"PRO",planStartedAt:new Date(now.getTime()-10*day),planExpiresAt:new Date(now.getTime()+30*day),planPaidCents:2365};
  const invoice={status:"CONFIRMED",billing:"monthly",paidAt:s.planStartedAt,amountCents:2365};
  assert.equal(subscriptionBilling(s,[invoice],now),"monthly");
  assert.equal(subscriptionBilling(s,[{...invoice,amountCents:100}],now),null);
  assert.equal(subscriptionBilling(s,[{...invoice,paidAt:new Date(now.getTime()-5*day)}],now),null);
});

test("personal subscription keeps running independently of school accounts", async () => {
  const { personalOnlyPolicy, schoolOnlyPolicy } = require("../src/services/institutionContract");
  const email = "multi-scope-test@example.invalid";
  const expiry = new Date(now.getTime() + 30 * day);
  const personal = { id: "personal-test", email, role: "STUDENT", status: "ACTIVE", accountScope: "PERSONAL", studentType: "INDIVIDUAL", planActive: "PREMIUM", planExpiresAt: expiry };
  const enrollment = (id) => ({ id: "student-" + id, email, role: "STUDENT", status: "ACTIVE", accountScope: "SCHOOL:" + id, studentType: "INSTITUTIONAL", institutionCode: id, planActive: "FREE" });
  const db = {
    institutionMembershipRequest: { findMany: async ({ where }) => [{ institutionId: where.institution.institutionCode.equals }] },
    institutionProfile: { findUnique: async () => ({ planStatus: "ACTIVE", planStartsAt: new Date(now.getTime() - day), planEndsAt: new Date(now.getTime() + 60 * day), moduleIds: ["simulados", "simulados_vestibule"] }) }
  };
  for (const id of ["school-a", "school-b", "course-c"]) {
    const policy = await schoolOnlyPolicy(db, enrollment(id), now);
    assert.equal(policy.institutionId, id);
    assert.equal(policy.personalPlan, "free");
    assert.equal(policy.mode, "PLATFORM");
  }
  assert.equal(personalOnlyPolicy(null, {...personal, planExpiresAt:null}).personalPlan, "premium");
  assert.equal(subscriptionPeriod(personal, now).planDaysRemaining, 30);
  assert.equal(subscriptionPeriod(personal, new Date(now.getTime() + 12 * day)).planDaysRemaining, 18);
  assert.equal(effectivePlan(personal, expiry), "free");
  assert.equal(personal.planExpiresAt, expiry);
});