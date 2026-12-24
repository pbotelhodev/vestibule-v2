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

module.exports = { subscriptionPeriod, effectivePlan };