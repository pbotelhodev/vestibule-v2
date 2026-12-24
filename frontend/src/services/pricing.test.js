import test from "node:test";
import assert from "node:assert/strict";
import { individualPrices, individualBilling, individualAnnualPaidMonths, planPrice, enterpriseRate, annualEnterpriseRate, enterpriseServices } from "./pricing.js";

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