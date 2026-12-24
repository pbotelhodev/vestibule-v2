import { digitsOnly } from "./formatters.js";
export const checkoutPath = plan => ["pro", "premium"].includes(plan) ? "/checkout/" + plan : null;

// Accept only known local checkout routes and existing student panel routes.
export function postAuthDestination(from) {
  if (typeof from !== "string" || /[\\\u0000-\u001f\u007f]/.test(from)) return "/student/dashboard";
  if (from === checkoutPath("pro") || from === checkoutPath("premium")) return from;
  if (/^\/student(?:\/|$)/.test(from)) return from;
  return "/student/dashboard";
}

export const shouldPreserveCheckout = from => from === checkoutPath("pro") || from === checkoutPath("premium");

export const isCheckoutPhoneValid = value => /^[1-9]\d{9,14}$/.test(digitsOnly(value));

export function checkoutAccountGaps(student) {
  const missing = [];
  if (typeof student?.name !== "string" || student.name.trim().length < 2) missing.push("name");
  if (typeof student?.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email.trim())) missing.push("email");
  if (!isCheckoutPhoneValid(student?.phone)) missing.push("phone");
  return missing;
}