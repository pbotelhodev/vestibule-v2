const test = require("node:test");
const assert = require("node:assert/strict");
const { monthWindow, getQuota, consumePurchasedCredit, canAccessPlan, canRepeatSimulation, simulationAttemptAccess } = require("../src/services/attemptQuota");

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
  const client={asaasPayment:{count:async()=>0},attempt:{count:async args=>{filter=args.where;return 2}}};
  const q=await getQuota(client,{studentId:"fixture",plan:"free"},new Date("2027-01-01T04:00:00Z"));
  assert.equal(q.remaining,0); assert.equal(q.limit,2);
  assert.equal(filter.institutionId,null);assert.equal(filter.deletedAt,null);assert.equal(filter.studentId,"fixture");assert.equal(filter.planAtAttempt,"FREE");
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
  const client = {asaasPayment:{count:async()=>0},attempt:{count:async ({where})=>rows.filter(row=>
    row.studentId === where.studentId && row.planAtAttempt === where.planAtAttempt &&
    (row.institutionId??null) === where.institutionId && row.registeredAt >= where.registeredAt.gte && row.registeredAt < where.registeredAt.lt
  ).length}};
  const access={studentId:"fixture",plan:"free"};
  const before=await getQuota(client,access,new Date("2027-01-01T02:59:59.999Z"));
  assert.equal(before.remaining,0);
  assert.equal(before.resetsAt.toISOString(),"2027-01-01T03:00:00.000Z");
  rows.push({studentId:"fixture",planAtAttempt:"FREE",institutionId:"school",registeredAt:new Date("2027-01-01T03:00:00Z")});
 const after=await getQuota(client,access,new Date("2027-01-01T03:00:00Z"));
  assert.equal(after.remaining,2);
  assert.equal(after.used,0);
  assert.equal(after.resetsAt.toISOString(),"2027-02-01T03:00:00.000Z");
  rows.push({studentId:"fixture",planAtAttempt:"FREE",registeredAt:new Date("2027-01-01T03:00:00Z")});
  assert.equal((await getQuota(client,access,new Date("2027-01-01T03:00:00Z"))).remaining,1);
});
test("institutional quota is separate and never repeats",()=>{
 const data={plan:"free",quota:{remaining:0,unlimited:false},simulation:{id:"school-exam",ownerInstitutionId:"school",requiredPlan:"PREMIUM"},entitlement:{allowed:true,institutionId:"school"}};
 const access=simulationAttemptAccess(data);assert(access.canStart);assert(!access.consumesPersonalCredit);assert(!access.canRetry);
 assert.equal(simulationAttemptAccess({...data,plan:"premium",count:1}).blockedReason,"ALREADY_COMPLETED");
 assert.equal(simulationAttemptAccess({...data,entitlement:{allowed:false}}).blockedReason,"NOT_AVAILABLE");
});

test("paid attempt balance remains independent of monthly quota and consumes once",async()=>{let count=2,consumed=null;const client={attempt:{count:async({where})=>{assert.equal(where.purchasedCredit,false);return count;}},asaasPayment:{count:async({where})=>{assert.equal(where.order.billing,"one_time");assert.equal(where.order.accountId,"fixture");return consumed?0:1;},findFirst:async()=>consumed?null:{id:"p"},updateMany:async({data})=>{consumed=data.consumedAttemptId;return {count:1};}}};const access={studentId:"fixture",plan:"free"};let q=await getQuota(client,access);assert.equal(q.monthlyRemaining,0);assert.equal(q.remaining,1);assert.equal(q.purchasedCredits,1);count=0;q=await getQuota(client,access);assert.equal(q.remaining,3);assert(await consumePurchasedCredit(client,"fixture","a1"));assert.equal(await consumePurchasedCredit(client,"fixture","a2"),false);assert.equal((await getQuota(client,access)).purchasedCredits,0);});

test("Free partially used December balance survives UTC midnight and resets only at Brasilia midnight", async () => {
  const rows = [{studentId:"fixture",planAtAttempt:"FREE",registeredAt:new Date("2026-12-31T18:00:00Z")}];
  const client={asaasPayment:{count:async()=>0},attempt:{count:async({where})=>rows.filter(row=>row.studentId===where.studentId&&row.planAtAttempt===where.planAtAttempt&&(row.institutionId??null)===where.institutionId&&row.registeredAt>=where.registeredAt.gte&&row.registeredAt<where.registeredAt.lt).length}};
  const access={studentId:"fixture",plan:"free"};
  for(const instant of ["2027-01-01T00:00:00Z","2027-01-01T02:59:59Z"]){
    const quota=await getQuota(client,access,new Date(instant));
    assert.equal(quota.remaining,1);assert.equal(quota.resetsAt.toISOString(),"2027-01-01T03:00:00.000Z");
  }
  const midnight=new Date("2027-01-01T03:00:00Z");
  assert.equal((await getQuota(client,access,midnight)).remaining,2);
  rows.push({studentId:"fixture",planAtAttempt:"FREE",registeredAt:midnight});
  assert.equal((await getQuota(client,access,midnight)).remaining,1);
  assert.equal(rows.length,2);
});
