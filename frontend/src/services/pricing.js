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
export const enterpriseBase = 5;
export const enterpriseServices = [
  { id: "simulados", label: "Simulados do Vestibule", price: 3 },
  { id: "provas", label: "Provas e simulados próprios", price: 2 },
  { id: "relatorios", label: "Relatórios avançados", price: 2 },
  { id: "questoes", label: "Banco de questões", price: 1 },
  { id: "redacao", label: "Redação com IA", price: 4 },
];
export const enterpriseRate = selected =>
  enterpriseBase + enterpriseServices.filter(module => selected.includes(module.id)).reduce((total, module) => total + module.price, 0);
export const annualEnterpriseRate = monthlyRate => Math.round(monthlyRate * 90) / 100;
