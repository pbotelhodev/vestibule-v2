import {test} from "node:test";
import assert from "node:assert/strict";
import {individualBilling,premiumUpgradeQuote} from "./pricing.js";
import {applyCheckoutCoupon,requestCheckoutCoupon} from "./checkoutCoupon.js";
const quote={plan:"premium",billing:"annual",listTotalCents:44900,percent:5,couponDiscountCents:2245,discountedTotalCents:42655,code:"SELLER"};
test("annual list total and discount render, then credit applies to discounted total",()=>{
  const base=individualBilling("premium","annual");
  const discounted=applyCheckoutCoupon(base,quote,"premium","annual");
  assert.equal(discounted.total,426.55);
  assert.equal(discounted.couponDiscount,22.45);
  assert.equal(discounted.monthlyEquivalent,42655/1200);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:50000},discounted.total,"annual").remainingCredit,73.45);
});
test("mismatched, missing, or malformed quotes never change price",()=>{
  const base=individualBilling("premium","annual");
  assert.equal(applyCheckoutCoupon(base,quote,"pro","annual"),base);
  assert.equal(applyCheckoutCoupon(base,quote,"premium","monthly"),base);
  assert.equal(applyCheckoutCoupon(base,{...quote,couponDiscountCents:4000},"premium","annual"),base);
  assert.equal(applyCheckoutCoupon(base,null,"premium","annual"),base);
});

test("coupon quote uses checkout API without dynamically re-importing the shared client",async()=>{
 const response={quote:"ok"},requests=[];
 const client={post:async(...args)=>{requests.push(args);return {data:response}}};
 assert.deepEqual(await requestCheckoutCoupon("pro","monthly"," code ","card",client),response);
 assert.deepEqual(requests,[["/checkout/quote",{plan:"pro",billing:"monthly",code:"CODE",paymentMethod:"card"}]]);
});