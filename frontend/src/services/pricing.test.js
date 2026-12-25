import test from "node:test";
import assert from "node:assert/strict";
import { individualPrices, individualBilling, individualAnnualPaidMonths, premiumUpgradeQuote, planPrice, enterpriseRate, annualEnterpriseRate, enterpriseServices, enterpriseDefaultModules } from "./pricing.js";

test("individual plan prices consistently match commercial pricing", () => {
  assert.equal(individualPrices.pro, 24.9);
  assert.equal(individualPrices.premium, 44.9);
  assert.match(planPrice("pro"), /24,90/);
  assert.match(planPrice("premium"), /44,90/);
});
test("institutional pricing includes both evaluation modules for R$7 and all resources cost R$14", () => {
  assert.equal(enterpriseRate([]), 7);
  assert.deepEqual(enterpriseDefaultModules, ["simulados", "provas"]);
  assert.equal(enterpriseRate(enterpriseDefaultModules), 7);
  assert.equal(enterpriseRate(["simulados"]), 7);
  assert.equal(enterpriseRate(["provas"]), 7);
  assert.equal(enterpriseRate(["simulados", "relatorios"]), 9);
  assert.equal(enterpriseRate(enterpriseServices.map(module => module.id)), 14);
  assert.equal(enterpriseRate(["simulados", "simulados", "unknown"]), 7);
  assert.equal(annualEnterpriseRate(14), 12.6);
});

test("annual individual subscriptions apply the discount to the full year in cents", () => {
  assert.equal(individualAnnualPaidMonths, 10);
  assert.deepEqual(individualBilling("pro","annual"), {annual:true,total:249,savings:49.8,monthlyEquivalent:20.75});
  assert.deepEqual(individualBilling("premium","annual"), {annual:true,total:449,savings:89.8,monthlyEquivalent:449/12});
  assert.equal(individualBilling("premium","monthly").total, 44.9);
});
test("upgrade quote subtracts actual credit only for annual Premium, preserving any excess", () => {
  assert.deepEqual(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:1245},449,"annual"),{confirmed:true,credit:12.45,discount:12.45,totalDue:436.55,remainingCredit:0,reference:null});
  assert.equal(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:50000},449,"annual").remainingCredit,51);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planDaysRemaining:15},449,"annual").confirmed,false);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planDaysRemaining:15},449,"annual").totalDue,436.55);
  assert.equal(premiumUpgradeQuote({planActive:"pro"},449,"annual"),null);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planUpgradeCreditCents:1245},44.90,"monthly"),null);
  assert.equal(premiumUpgradeQuote({planActive:"pro",planDaysRemaining:15},44.90,"monthly"),null);
});
