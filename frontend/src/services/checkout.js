export const checkoutPath = plan => ["pro", "premium"].includes(plan) ? "/checkout/" + plan : null;

// Accept only known local checkout routes and existing student panel routes.
export function postAuthDestination(from) {
  if (typeof from !== "string" || /[\\\u0000-\u001f\u007f]/.test(from)) return "/student/dashboard";
  if (from === checkoutPath("pro") || from === checkoutPath("premium")) return from;
  if (/^\/student(?:\/|$)/.test(from)) return from;
  return "/student/dashboard";
}

export const shouldPreserveCheckout = from => from === checkoutPath("pro") || from === checkoutPath("premium");
