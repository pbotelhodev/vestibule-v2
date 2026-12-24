import test from "node:test";
import assert from "node:assert/strict";
import { individualPrices, individualBilling, individualAnnualPaidMonths, premiumUpgradeQuote, planPrice, enterpriseRate, annualEnterpriseRate, enterpriseServices } from "./pricing.js";

test("individual plan prices consistently match commercial pricing", () => {
  assert.equal(individualPrices.pro, 24.9);
  assert.equal(individualPrices.premium, 44.9);
  assert.match(planPrice("pro"), /24,90/);
  assert.match(planPrice("premium"), /44,90/);
});
test("institutional pricing starts at R$5 and all five modules cost R$17", () => {
  assert.equal(enterpriseRate([]), 5);
  assert.equal(enterpriseRate(["simulados", "relatorios"]), 10);
  assert.equal(enterpriseRate(enterpriseServices.map(module => module.id)), 17);
  assert.equal(enterpriseRate(["simulados", "simulados", "unknown"]), 8);
  assert.equal(annualEnterpriseRate(17), 15.3);
});

test("annual individual subscriptions apply the discount to the full year in cents", () => {
  assert.equal(individualAnnualPaidMonths, 10);
  assert.deepEqual(individualBilling("pro","annual"), {annual:true,total:249,savings:49.8,monthlyEquivalent:20.75});
  assert.deepEqual(individualBilling("premium","annual"), {annual:true,total:449,savings:89.8,monthlyEquivalent:449/12});
  assert.equal(individualBilling("premium","monthly").total, 44.9);
});
test("upgrade quote subtracts actual credit and preserves any excess, estimates clearly without a payment record", () => {
  assert.deepEqual(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:1245},44.90),{confirmed:true,credit:12.45,discount:12.45,totalDue:32.45,remainingCredit:0,reference:null});
  assert.equal(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:5000},44.90).remainingCredit,5.10);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planDaysRemaining:15},44.90).confirmed,false);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planDaysRemaining:15},44.90).totalDue,32.45);
  assert.equal(premiumUpgradeQuote({planActive:"pro"},44.90),null);
});