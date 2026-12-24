import test from "node:test";
import assert from "node:assert/strict";
import { individualPrices, planPrice, enterpriseRate, annualEnterpriseRate, enterpriseServices } from "./pricing.js";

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
