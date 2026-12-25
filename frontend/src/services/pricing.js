export const individualPrices = Object.freeze({ free: 0, pro: 24.9, premium: 44.9 });
export const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const planPrice = plan => plan === "free" ? "R$0" : money(individualPrices[plan]);

export const individualAnnualPaidMonths = 10;
export function individualBilling(plan, billing = "monthly") {
  const monthlyCents = Math.round((individualPrices[plan] ?? 0) * 100);
  const annual = billing === "annual";
  const regularCents = monthlyCents * (annual ? 12 : 1);
  const totalCents = annual ? monthlyCents * individualAnnualPaidMonths : regularCents;
  return { annual, total: totalCents / 100, savings: (regularCents - totalCents) / 100, monthlyEquivalent: totalCents / (annual ? 1200 : 100) };
}
export function premiumUpgradeQuote(student, total, billing) {
  // Proportional credit is offered only for the annual Premium upgrade.
  if (billing !== "annual") return null;
  if (String(student?.planActive || "").toLowerCase() !== "pro") return null;
  const priceCents = Math.round(total * 100);
  const confirmed = Number.isSafeInteger(student?.planUpgradeCreditCents) && student.planUpgradeCreditCents >= 0;
  const days = student?.planDaysRemaining;
  if (!confirmed && (!Number.isInteger(days) || days <= 0)) return null;
  const annualReference = !confirmed && days > 30;
  const referenceDays = annualReference ? 365 : 30;
  const reference = annualReference ? individualBilling("pro", "annual").total : individualBilling("pro", "monthly").total;
  const creditCents = confirmed ? student.planUpgradeCreditCents : Math.round(reference * 100 * Math.min(days, referenceDays) / referenceDays);
  return {
    confirmed,
    credit: creditCents / 100,
    discount: Math.min(creditCents, priceCents) / 100,
    totalDue: Math.max(0, priceCents - creditCents) / 100,
    remainingCredit: Math.max(0, creditCents - priceCents) / 100,
    reference: confirmed ? null : (annualReference ? "Pro anual, 365 dias" : "Pro mensal, 30 dias"),
  };
}
export const enterpriseBase = 7;
export const enterpriseDefaultModules = Object.freeze(["simulados", "provas"]);
export const enterpriseServices = [
  { id: "simulados", label: "Simulados do Vestibule", price: 0 },
  { id: "provas", label: "Provas e simulados próprios", price: 0 },
  { id: "relatorios", label: "Relatórios avançados", price: 2 },
  { id: "questoes", label: "Banco de questões", price: 1 },
  { id: "redacao", label: "Redação com IA", price: 4 },
];
export const enterpriseRate = selected =>
  enterpriseBase + enterpriseServices.filter(module => selected.includes(module.id)).reduce((total, module) => total + module.price, 0);
export const annualEnterpriseRate = monthlyRate => Math.round(monthlyRate * 90) / 100;
