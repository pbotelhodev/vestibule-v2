import {test} from "node:test";
import assert from "node:assert/strict";
import {institutionContractPricing} from "./institutionContractPricing.js";
test("monthly negotiated unit value and seats determine the exact monthly or annual contract total",()=>{
  assert.deepEqual(institutionContractPricing(1700,"annual",50),{months:12,monthlyCents:1700,perStudentCents:20400,totalCents:1020000,seats:50});
  assert.equal(institutionContractPricing(1700,"monthly",50).totalCents,85000);
  assert.equal(institutionContractPricing(1999,"annual",null).perStudentCents,23988);
  assert.equal(institutionContractPricing(1999,"annual",null).totalCents,null);
  assert.equal(institutionContractPricing(null,"annual",50),null);
  assert.equal(institutionContractPricing(1700,"bad",50),null);
  assert.equal(institutionContractPricing(0,"annual",50).totalCents,0);
});
