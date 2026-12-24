import test from "node:test";
import assert from "node:assert/strict";
import { getSimulationStatus, isFreeQuotaBlocked } from "./simulationStatus.js";

const exhausted = { requiredPlan: "FREE", monthlyBlocked: true, canStart: false };
test("an exhausted Free account can open extra-attempt options for a new Free exam", () => {
  assert.equal(isFreeQuotaBlocked(exhausted, "FREE"), true);
  assert.equal(getSimulationStatus(exhausted, "FREE"), "locked");
});
test("completed results remain available even when the Free quota is exhausted", () => {
  const completed = { ...exhausted, alreadyDone: true };
  assert.equal(isFreeQuotaBlocked(completed, "free"), false);
  assert.equal(getSimulationStatus(completed, "free"), "done");
});
test("paid-tier simulations, paid users and landing previews do not receive Free credit actions", () => {
  assert.equal(isFreeQuotaBlocked({ ...exhausted, requiredPlan: "PRO" }, "free"), false);
  assert.equal(isFreeQuotaBlocked({ ...exhausted, requiredPlan: "PREMIUM" }, "free"), false);
  assert.equal(isFreeQuotaBlocked(exhausted, "pro"), false);
  assert.equal(isFreeQuotaBlocked(exhausted, "premium"), false);
  assert.equal(isFreeQuotaBlocked(exhausted, "free", true), false);
  assert.equal(isFreeQuotaBlocked({ ...exhausted, monthlyBlocked: false }, "free"), false);
  assert.equal(isFreeQuotaBlocked({ ...exhausted, canStart: true }, "free"), false);
});

test("institutional access bypasses personal tier and quota",()=>{
 const covered={requiredPlan:"PREMIUM",institutional:true,privateSchoolExam:false,monthlyBlocked:false,canStart:true};
 assert.equal(getSimulationStatus(covered,"free"),"available");
 assert.equal(isFreeQuotaBlocked(covered,"free"),false);
 assert.equal(getSimulationStatus({...covered,alreadyDone:true,canStart:false},"premium"),"done");
});
