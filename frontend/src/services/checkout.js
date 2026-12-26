import { digitsOnly } from "./formatters.js";
// Sandbox checkout is never a production payment path. Future live support must
// explicitly implement and verify a separate gateway flow.
export const sandboxPaymentAllowed = (config, method) => config?.environment === "sandbox" && config?.enabled === true && (method === "pix" ? config.pix === true : method === "card" ? config.card === true : method === "pix_automatic" ? config.pixAutomatic === true : false);
// A new checkout can resume an unresolved payment, but never a previous receipt.
export const paymentOrderStatus = order => String(order?.status || "").toUpperCase();
export const paymentOrderConfirmed = order => ["PAID","CONFIRMED","RECEIVED","COMPLETED"].includes(paymentOrderStatus(order));
export const paymentOrderEnded = order => ["CANCELED","CANCELLED","EXPIRED","REFUNDED","FAILED","DECLINED"].includes(paymentOrderStatus(order));
export const paymentOrderPending = order => Boolean(order?.id) && !paymentOrderConfirmed(order) && !paymentOrderEnded(order);
export const checkoutProduct = order => order?.product === "attempt" ? "attempt" : "subscription";
export function resumeCheckoutOrder(list,plan,billing,method,product="subscription") {
  const open=list.filter(item=>checkoutProduct(item)===product&&paymentOrderPending(item));
  return open.find(item=>item.plan===plan.toLowerCase()&&item.billing===billing&&item.paymentMethod===method) || open[0] || null;
}
export const checkoutPath = (plan, billing, method, intent) => {
  if (!["pro", "premium"].includes(plan)) return null;
  const base = "/checkout/" + plan;
  const params = new URLSearchParams();
  if (billing !== undefined || method !== undefined) {
    params.set("billing", billing === "annual" ? "annual" : "monthly");
    params.set("method", method === "card" ? "card" : "pix");
  }
  if (intent === "subscribe") params.set("intent", "subscribe");
  return params.size ? base + "?" + params.toString() : base;
};

export const shouldPreserveCheckout = from => {
  if (typeof from !== "string" || !/^\/checkout\/(pro|premium)(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(from)) return false;
  const params = new URLSearchParams(from.split("?")[1]);
  const valid = {billing:/^(monthly|annual)$/,method:/^(pix|card)$/,intent:/^subscribe$/,cupom:/^[A-Z0-9_-]{1,64}$/i,order:/^[a-f0-9]{32}$/};
  const keys = new Set();
  for(const [key,value] of params) {
    if(!Object.hasOwn(valid,key)||keys.has(key)||!valid[key].test(value))return false;
    keys.add(key);
  }
  return true;
};

export function checkoutPresentation(search, planName) {
  const subscribing = new URLSearchParams(search).get("intent") === "subscribe";
  return subscribing ? {title:"Finalize sua assinatura",description:"Seu próximo passo começa aqui. Confira sua conta e escolha como deseja pagar."} : {title:"Conheça o Vestibule " + planName,description:"Descubra o que o plano oferece para sua preparação e escolha a melhor opção para estudar no seu ritmo."};
}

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
  if (typeof from !== "string" || from.includes("\\") || Array.from(from).some(char => char.charCodeAt(0) <= 31 || char.charCodeAt(0) === 127)) return "/student/dashboard";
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