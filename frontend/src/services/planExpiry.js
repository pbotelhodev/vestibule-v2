export function getPlanExpiry(student) {
  const plan = String(student?.planActive ?? "").toLowerCase();
  if (!["pro","premium"].includes(plan) || !student?.planExpiresAt) return null;
  const date = new Date(student.planExpiresAt);
  if (Number.isNaN(date.getTime())) return null;
  const rawDays = student.planDaysRemaining;
  const days = rawDays != null && Number.isInteger(rawDays) ? rawDays : null;
  const billing = ["annual","monthly"].includes(student.planBilling) ? student.planBilling : null;
  const renewalWindow = billing === "annual" ? 30 : 5;
  return { date: date.toLocaleDateString("pt-BR", {timeZone:"America/Sao_Paulo"}), days, billing, showRenewal:days!==null && days>=0 && days<=renewalWindow };
}
