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
export const enterpriseMinimumStudents = 20;
export const enterpriseEvaluationModules = Object.freeze(["simulados","provas"]);
export const enterpriseDefaultModules = Object.freeze(["simulados"]);
export const enterpriseSecondEvaluationPrice = 3;
export const hasEnterpriseEvaluation = selected => enterpriseEvaluationModules.some(id => selected.includes(id));
export const hasBothEnterpriseEvaluations = selected => enterpriseEvaluationModules.every(id => selected.includes(id));
export const enterpriseServices = [
  { id: "simulados", label: "Simulados do Vestibule", description:"Acervo de simulados prontos para os alunos", price: 0 },
  { id: "provas", label: "Avaliações próprias", description:"Provas e simulados agendados por turma", price: 0 },
  { id: "relatorios", label: "Relatórios avançados", description:"Exportação PDF/Excel/CSV e diagnóstico pedagógico", price: 2 },
  { id: "questoes", label: "Banco de questões", description:"Organize e reutilize questões nas avaliações", price: 2 },
  { id: "redacao", label: "Redação sem IA", description:"Correção pelos professores da instituição", price: 2 },
  { id: "redacao_ia", label: "Redação com IA", description:"Correção pedagógica e análise por IA", price: 4 },
];
export const enterpriseEssayModules = Object.freeze(["redacao","redacao_ia"]);
export function toggleEnterpriseModule(selected,id) {
  const next=selected.includes(id)?selected.filter(value=>value!==id):[...selected.filter(value=>!enterpriseEssayModules.includes(id)||!enterpriseEssayModules.includes(value)),id];
  return hasEnterpriseEvaluation(next)?next:selected;
}
export const enterpriseRate = selected =>
  enterpriseBase + (hasBothEnterpriseEvaluations(selected) ? enterpriseSecondEvaluationPrice : 0) + enterpriseServices.filter(module => selected.includes(module.id)&&!(module.id==="redacao"&&selected.includes("redacao_ia"))).reduce((total, module) => total + module.price, 0);
export function enterpriseProposalPath(quantity, selected) {
  const params = new URLSearchParams({view:"enterprise"});
  if(Number.isInteger(quantity)&&quantity>=enterpriseMinimumStudents&&quantity<=100000)params.set("alunos",String(quantity));
  const available=enterpriseServices.filter(service=>selected.includes(service.id)&&!(service.id==="redacao"&&selected.includes("redacao_ia"))).map(service=>service.id);
  if(hasEnterpriseEvaluation(available))params.set("modulos",available.join(","));
  return "/planos?"+params.toString()+"#proposta-institucional";
}
export function enterpriseProposalSelection(search) {
  const params=new URLSearchParams(search);
  const count=params.get("alunos")||"";
  const ids=(params.get("modulos")||"").split(",");
  const selected=enterpriseServices.filter(service=>ids.includes(service.id)&&!(service.id==="redacao"&&ids.includes("redacao_ia"))).map(service=>service.id);
  return {quantity:/^[1-9]\d{0,5}$/.test(count)&&Number(count)>=enterpriseMinimumStudents&&Number(count)<=100000?count:"",selected:hasEnterpriseEvaluation(selected)?selected:[...enterpriseDefaultModules]};
}
export const annualEnterpriseRate = monthlyRate => Math.round(monthlyRate * 90) / 100;
