const { normalizePlan } = require("./attemptQuota");
const DAY = 24 * 60 * 60 * 1000;

// A missing expiry denotes an existing manually assigned entitlement;
// never manufacture a purchase, start date or end date for it.
function subscriptionPeriod(student, now = new Date()) {
  const storedPlan = normalizePlan(student?.planActive);
  if (storedPlan === "free" || student?.planExpiresAt == null) {
    return { planActive: storedPlan, planExpiresAt: null, planDaysRemaining: null };
  }
  const expiry = new Date(student.planExpiresAt);
  const ms = expiry.getTime() - new Date(now).getTime();
  if (!Number.isFinite(ms)) {
    return { planActive: "free", planExpiresAt: null, planDaysRemaining: null };
  }
  return {
    planActive: ms > 0 ? storedPlan : "free",
    planExpiresAt: expiry,
    planDaysRemaining: Math.max(0, Math.ceil(ms / DAY)),
  };
}

const effectivePlan = (student, now) => subscriptionPeriod(student, now).planActive;

// Credit is computed only from the recorded paid term. No list price or
// invented start date may be used as a confirmed amount.
function planUpgradeCreditCents(student, now = new Date()) {
  if(effectivePlan(student, now) !== "pro" || student?.planStartedAt == null || student?.planExpiresAt == null || student?.planPaidCents == null) return null;
  const start = new Date(student.planStartedAt).getTime();
  const end = new Date(student.planExpiresAt).getTime();
  const time = new Date(now).getTime();
  const amount = student.planPaidCents;
  if(!Number.isSafeInteger(amount) || amount < 0 || ![start,end,time].every(Number.isFinite) || end <= start || time < start || time >= end) return null;
  return Math.min(amount, Math.max(0, Math.round(amount * (end-time) / (end-start))));
}

module.exports = { subscriptionPeriod, effectivePlan, planUpgradeCreditCents };