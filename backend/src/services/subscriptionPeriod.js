const { normalizePlan } = require("./attemptQuota");
const DAY = 24 * 60 * 60 * 1000;

// A missing expiry denotes an existing manually assigned entitlement;
// never manufacture a purchase, start date or end date for it.
function subscriptionPeriod(student, now = new Date()) {
  const storedPlan = normalizePlan(student?.planActive);
  if (storedPlan === "free" || student?.planExpiresAt == null) {
    return {
      planActive: storedPlan,
      planExpiresAt: null,
      planDaysRemaining: null,
    };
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

const effectivePlan = (student, now) =>
  subscriptionPeriod(student, now).planActive;

// Credit is computed only from the recorded paid term. No list price or
// invented start date may be used as a confirmed amount.
function planUpgradeCreditCents(student, now = new Date()) {
  if (
    effectivePlan(student, now) !== "pro" ||
    student?.planStartedAt == null ||
    student?.planExpiresAt == null ||
    student?.planPaidCents == null
  )
    return null;
  const start = new Date(student.planStartedAt).getTime();
  const end = new Date(student.planExpiresAt).getTime();
  const time = new Date(now).getTime();
  const amount = student.planPaidCents;
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    ![start, end, time].every(Number.isFinite) ||
    end <= start ||
    time < start ||
    time >= end
  )
    return null;
  return Math.min(
    amount,
    Math.max(0, Math.round((amount * (end - time)) / (end - start))),
  );
}

// The contract cycle is determined by the recorded term, not its remaining days.
function termBilling(start, end) {
  if (start == null || end == null) return null;
  const days = (new Date(end).getTime() - new Date(start).getTime()) / DAY;
  if (days >= 27 && days <= 32) return "monthly";
  if (days >= 360 && days <= 370) return "annual";
  return null;
}

function subscriptionBilling(student, invoices = [], now = new Date()) {
  const period = subscriptionPeriod(student, now);
  if (period.planActive === "free" || !period.planExpiresAt) return null;
  const start =
    student.planStartedAt == null
      ? null
      : new Date(student.planStartedAt).getTime();
  // An invoice tied to this recorded paid term overrides date-based inference:
  // the expiry may have been extended without changing the billing cycle.
  const cycles = new Set(
    invoices
      .filter(
        (invoice) =>
          invoice.status === "CONFIRMED" &&
          invoice.paidAt != null &&
          ["monthly", "annual"].includes(invoice.billing) &&
          new Date(invoice.paidAt).getTime() <= new Date(now).getTime() &&
          (start !== null
            ? Number.isFinite(start) &&
              Math.abs(new Date(invoice.paidAt).getTime() - start) <= DAY &&
              (student.planPaidCents == null ||
                student.planPaidCents === invoice.amountCents)
            : termBilling(invoice.paidAt, period.planExpiresAt) ===
              invoice.billing),
      )
      .map((invoice) => invoice.billing),
  );
  if (cycles.size === 1) return [...cycles][0];
  if (cycles.size > 1) return null;
  return termBilling(student.planStartedAt, period.planExpiresAt);
}

module.exports = {
  subscriptionPeriod,
  effectivePlan,
  planUpgradeCreditCents,
  subscriptionBilling,
};
