import { test } from "node:test";
import assert from "node:assert/strict";
import { getPlanExpiry } from "./planExpiry.js";

test("expiry requires paid plan and valid date", ()=>{
  assert.equal(getPlanExpiry({planActive:"free",planExpiresAt:"2027-01-20T15:00:00Z",planDaysRemaining:15}),null);
  assert.equal(getPlanExpiry({planActive:"premium",planExpiresAt:null,planDaysRemaining:15}),null);
  assert.equal(getPlanExpiry({planActive:"pro",planExpiresAt:"invalid",planDaysRemaining:15}),null);
});
test("paid expiry is known without inventing remaining days",()=>{
  const result=getPlanExpiry({planActive:"premium",planExpiresAt:"2027-01-20T15:00:00Z",planDaysRemaining:null});
  assert.equal(result.date,"20/01/2027");
  assert.equal(result.days,null);
  assert.equal(result.showRenewal,false);
});
test("renewal threshold is inclusive, no past expiry",()=>{
  for (const days of [0,1,30]) assert.equal(getPlanExpiry({planActive:"pro",planExpiresAt:"2027-01-20T15:00:00Z",planDaysRemaining:days}).showRenewal,true);
  for (const days of [31,-1]) assert.equal(getPlanExpiry({planActive:"premium",planExpiresAt:"2027-01-20T15:00:00Z",planDaysRemaining:days}).showRenewal,false);
});
