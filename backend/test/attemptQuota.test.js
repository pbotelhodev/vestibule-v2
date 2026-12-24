const test = require("node:test");
const assert = require("node:assert/strict");
const { monthWindow, getQuota, canAccessPlan, canRepeatSimulation } = require("../src/services/attemptQuota");

test("monthly interval changes at midnight Brasília, including year rollover", () => {
  const before = monthWindow(new Date("2027-01-01T02:59:59Z"));
  assert.equal(before.start.toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(before.end.toISOString(), "2027-01-01T03:00:00.000Z");
  const after = monthWindow(new Date("2027-01-01T03:00:00Z"));
  assert.equal(after.start.toISOString(), "2027-01-01T03:00:00.000Z");
  assert.equal(after.end.toISOString(), "2027-02-01T03:00:00.000Z");
});
test("free counts only its own Free submissions this month, not per simulation", async () => {
  let filter;
  const client={attempt:{count:async args=>{filter=args.where;return 2}}};
  const q=await getQuota(client,{studentId:"fixture",plan:"free"},new Date("2027-01-01T04:00:00Z"));
  assert.equal(q.remaining,0); assert.equal(q.limit,2);
  assert.equal(filter.deletedAt,null);assert.equal(filter.studentId,"fixture");assert.equal(filter.planAtAttempt,"FREE");
  assert.equal(filter.registeredAt.gte.toISOString(),"2027-01-01T03:00:00.000Z");
  assert(!Object.hasOwn(filter,"simulationId"));
});
test("paid plans are unlimited and do not query quota counters",async()=>{
  for (const plan of ["pro","premium"]) {
    const q=await getQuota({}, {studentId:"fixture",plan});
    assert.equal(q.unlimited,true);assert.equal(q.limit,null);assert.equal(q.remaining,null);
  }
});
test("plan hierarchy still applies to simulation access",()=>{
  assert(canAccessPlan("premium","PRO"));
  assert(!canAccessPlan("pro","PREMIUM"));
  assert(!canAccessPlan("free","PRO"));
});

test("only Premium can repeat completed simulations, including after downgrade", () => {
  assert.equal(canRepeatSimulation("free"), false);
  assert.equal(canRepeatSimulation("PRO"), false);
  assert.equal(canRepeatSimulation("PREMIUM"), true);
  assert.equal(canRepeatSimulation(undefined), false);
});


test("Free has two new global attempts automatically at midnight in Brasilia", async () => {
  const rows = [
    {studentId:"fixture",planAtAttempt:"FREE",registeredAt:new Date("2026-12-23T14:00:00Z")},
    {studentId:"fixture",planAtAttempt:"FREE",registeredAt:new Date("2027-01-01T02:59:59.999Z")},
    {studentId:"fixture",planAtAttempt:"PRO",registeredAt:new Date("2027-01-01T03:00:00Z")},
    {studentId:"other",planAtAttempt:"FREE",registeredAt:new Date("2027-01-01T03:00:00Z")},
  ];
  const client = {attempt:{count:async ({where})=>rows.filter(row=>
    row.studentId === where.studentId && row.planAtAttempt === where.planAtAttempt &&
    row.registeredAt >= where.registeredAt.gte && row.registeredAt < where.registeredAt.lt
  ).length}};
  const access={studentId:"fixture",plan:"free"};
  const before=await getQuota(client,access,new Date("2027-01-01T02:59:59.999Z"));
  assert.equal(before.remaining,0);
  assert.equal(before.resetsAt.toISOString(),"2027-01-01T03:00:00.000Z");
  const after=await getQuota(client,access,new Date("2027-01-01T03:00:00Z"));
  assert.equal(after.remaining,2);
  assert.equal(after.used,0);
  assert.equal(after.resetsAt.toISOString(),"2027-02-01T03:00:00.000Z");
  rows.push({studentId:"fixture",planAtAttempt:"FREE",registeredAt:new Date("2027-01-01T03:00:00Z")});
  assert.equal((await getQuota(client,access,new Date("2027-01-01T03:00:00Z"))).remaining,1);
});