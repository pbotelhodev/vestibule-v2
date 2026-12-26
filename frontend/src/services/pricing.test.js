import test from "node:test";
import assert from "node:assert/strict";
import { individualPrices, individualBilling, individualAnnualPaidMonths, premiumUpgradeQuote, planPrice, enterpriseRate, annualEnterpriseRate, enterpriseServices, enterpriseDefaultModules, enterpriseProposalPath, enterpriseProposalSelection, hasEnterpriseEvaluation, toggleEnterpriseModule } from "./pricing.js";

test("individual plan prices consistently match commercial pricing", () => {
  assert.equal(individualPrices.pro, 24.9);
  assert.equal(individualPrices.premium, 44.9);
  assert.match(planPrice("pro"), /24,90/);
  assert.match(planPrice("premium"), /44,90/);
});
test("institutional pricing includes one evaluation modality for R$7, both R$10, manual essays R$2 and AI essays R$4", () => {
  assert.equal(enterpriseRate([]), 7);
  assert.deepEqual(enterpriseDefaultModules, ["simulados"]);
  assert.equal(enterpriseRate(enterpriseDefaultModules), 7);
  assert.equal(enterpriseRate(["simulados"]), 7);
  assert.equal(enterpriseRate(["provas"]), 7);
  assert.equal(enterpriseRate(["simulados", "relatorios"]), 9);
  assert.equal(enterpriseRate(["simulados","provas"]), 10);
  assert.equal(enterpriseRate(["simulados", "redacao"]), 9);
  assert.equal(enterpriseRate(["provas", "questoes"]), 9);
  assert.equal(enterpriseRate(["simulados", "questoes", "redacao"]), 11);
  assert.equal(enterpriseRate(["simulados", "redacao_ia"]), 11);
  assert.equal(enterpriseRate(enterpriseServices.map(module => module.id)), 18);
  assert.deepEqual(toggleEnterpriseModule(["simulados","redacao"],"redacao_ia"),["simulados","redacao_ia"]);
  assert.deepEqual(toggleEnterpriseModule(["simulados","redacao_ia"],"redacao"),["simulados","redacao"]);
  assert.equal(enterpriseRate(["simulados", "simulados", "unknown"]), 7);
  assert.equal(annualEnterpriseRate(16), 14.4);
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

test("proposal carries quantity and chosen valid modules from landing without pricing in the URL",()=>{
 const url=enterpriseProposalPath(123,["provas","simulados","redacao","unknown"]);
 const params=url.split("?")[1].split("#")[0];
 assert.deepEqual(enterpriseProposalSelection(params),{quantity:"123",selected:["simulados","provas","redacao"]});
 assert.deepEqual(enterpriseProposalSelection("alunos=0&modulos=redacao,invalid"),{quantity:"",selected:["simulados"]});
 assert.equal(hasEnterpriseEvaluation(["relatorios"]),false);
 assert.equal(enterpriseProposalSelection("alunos=19&modulos=provas").quantity,"");
 assert.equal(enterpriseProposalSelection("alunos=20&modulos=provas").quantity,"20");
 assert.equal(hasEnterpriseEvaluation(["provas"]),true);
});
