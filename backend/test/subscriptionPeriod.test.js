const test = require("node:test");
const assert = require("node:assert/strict");
const { subscriptionPeriod, effectivePlan } = require("../src/services/subscriptionPeriod");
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