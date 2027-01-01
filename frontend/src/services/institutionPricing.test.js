import {test} from "node:test";
import assert from "node:assert/strict";
import {pricingForm,pricingPayload,pricingEstimate,parsePriceText} from "./institutionPricing.js";
test("legacy lead price is the already negotiated net rate; do not discount again",()=>{
 const form=pricingForm({pricePerStudentCents:1700});
 const {payload}=pricingPayload(form,"annual",{seatLimit:50,required:true});
 assert.deepEqual(payload,{pricingMode:"PER_STUDENT",pricePerStudentCents:1700,fixedAnnualCents:null,discountBasisPoints:null,discountCents:null});
 assert.equal(pricingEstimate({...payload,billingCycle:"annual"},50).net,1020000);
});
test("fixed annual final ignores and clears discounts, regardless of enrollment",()=>{
 const form=pricingForm({pricingMode:"FIXED_ANNUAL",fixedAnnualCents:100005,discountBasisPoints:1250});
 const {payload}=pricingPayload(form,"annual");
 assert.equal(payload.pricePerStudentCents,null);
 assert.equal(payload.discountBasisPoints,null);assert.equal(payload.discountCents,null);assert.equal(pricingEstimate({...payload,billingCycle:"annual"},3).net,100005);
 assert.equal(pricingEstimate({...payload,billingCycle:"annual"},100).net,100005);
});
test("switching to monthly clears fixed amount and percent or money is mutually exclusive",()=>{
 const form={...pricingForm({pricingMode:"FIXED_ANNUAL",fixedAnnualCents:200000,discountCents:1500}),unit:"20,00",percent:"10,00",discountMode:"PERCENT"};
 const fixed=pricingPayload(form,"annual",{seatLimit:2}).payload;assert.equal(fixed.discountBasisPoints,null);assert.equal(fixed.discountCents,null);
 const {payload}=pricingPayload(form,"monthly",{seatLimit:2});
 assert.deepEqual(payload,{pricingMode:"PER_STUDENT",pricePerStudentCents:2000,fixedAnnualCents:null,discountBasisPoints:1000,discountCents:null});
 assert.equal(pricingEstimate({...payload,billingCycle:"monthly"},2).net,3600);
});
test("fixed discounts cannot exceed forecast or fixed gross and clamp for lower live enrollment",()=>{
 const form=pricingForm({pricePerStudentCents:2000,discountCents:5000});
 assert.ok(pricingPayload(form,"monthly",{seatLimit:2}).error);
 assert.ok(pricingPayload(form,"monthly").error);
 const {payload}=pricingPayload(form,"monthly",{seatLimit:3});
 assert.equal(pricingEstimate({...payload,billingCycle:"monthly"},1).net,0);
 assert.equal(pricingPayload(pricingForm({pricingMode:"FIXED_ANNUAL",fixedAnnualCents:10000,discountCents:10001}),"annual").payload.discountCents,null);
});
test("currency is exact and malformed values invalid",()=>{
 assert.equal(parsePriceText("1.234,56"),123456);
 assert.equal(parsePriceText("12.34"),1234);
 assert.ok(Number.isNaN(parsePriceText("12,345")));
 assert.ok(pricingPayload({...pricingForm({pricePerStudentCents:2000}),discountMode:"PERCENT",percent:"100,01"},"annual",{seatLimit:3}).error);
});
