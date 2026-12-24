import { digitsOnly } from "./formatters.js";
export const checkoutPath = (plan, billing, method) => {
  if (!["pro", "premium"].includes(plan)) return null;
  const base = "/checkout/" + plan;
  if (billing === undefined && method === undefined) return base;
  return base + "?" + new URLSearchParams({
    billing: billing === "annual" ? "annual" : "monthly",
    method: method === "card" ? "card" : "pix",
  }).toString();
};

export const shouldPreserveCheckout = from =>
  typeof from === "string" && /^\/checkout\/(pro|premium)(\?billing=(monthly|annual)&method=(pix|card))?$/.test(from);

export function checkoutReturnFrom(location) {
  const explicit = new URLSearchParams(location?.search || "").get("returnTo");
  if (shouldPreserveCheckout(explicit)) return explicit;
  return shouldPreserveCheckout(location?.state?.from) ? location.state.from : undefined;
}

export function checkoutAuthPath(page, from) {
  const base = page === "signup" ? "/signup" : "/login";
  return shouldPreserveCheckout(from) ? base + "?" + new URLSearchParams({ returnTo: from }).toString() : base;
}

// Accept only known local checkout routes and existing student panel routes.
export function postAuthDestination(from) {
  if (typeof from !== "string" || /[\\\u0000-\u001f\u007f]/.test(from)) return "/student/dashboard";
  if (shouldPreserveCheckout(from) || from === "/staff") return from;
  if (/^\/student(?:\/|$)/.test(from)) return from;
  return "/student/dashboard";
}



export function subscriptionMode(activePlan, selectedPlan) {
  const active = String(activePlan ?? "").toLowerCase();
  const target = String(selectedPlan ?? "").toLowerCase();
  if (["pro", "premium"].includes(active) && active === target) return "renew";
  if (active === "pro" && target === "premium") return "upgrade";
  if (active === "premium" && target === "pro") return "downgrade";
  return "new";
}
export const isCheckoutPhoneValid = value => /^[1-9]\d{9,14}$/.test(digitsOnly(value));

export function checkoutAccountGaps(student) {
  const missing = [];
  if (typeof student?.name !== "string" || student.name.trim().length < 2) missing.push("name");
  if (typeof student?.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email.trim())) missing.push("email");
  if (!isCheckoutPhoneValid(student?.phone)) missing.push("phone");
  return missing;
}