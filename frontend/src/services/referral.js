// Only a coupon code travels in referral links; the server remains the source of truth.
export const referralCode = value => typeof value === "string" && /^[A-Z0-9_-]{1,64}$/.test(value.trim().toUpperCase()) ? value.trim().toUpperCase() : "";
export const referralFromSearch = search => referralCode(new URLSearchParams(search).get("cupom"));
export function referralPlansPath(code) {
  const params=new URLSearchParams({view:"user"});
  const valid=referralCode(code);
  if(valid)params.set("cupom",valid);
  return "/planos?"+params;
}
export const referralUrl = code => referralCode(code) ? "https://vestibule.com.br"+referralPlansPath(code) : "";
export function withReferral(path,code) {
  const valid=referralCode(code);
  if(!valid||!/^\/checkout\/(pro|premium)(?:\?|$)/.test(path))return path;
  const [route,query=""]=path.split("?");
  const params=new URLSearchParams(query);params.set("cupom",valid);
  return route+"?"+params;
}
