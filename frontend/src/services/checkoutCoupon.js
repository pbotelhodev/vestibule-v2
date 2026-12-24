export const normalizePromoCode = value => typeof value === "string" ? value.trim().toUpperCase() : "";
export async function requestCheckoutCoupon(plan,billing,code,method) {
  const {default:api}=await import("./api.js");
  const response=await api.post("/checkout/quote",{plan,billing,code:normalizePromoCode(code),paymentMethod:method==="card"?"card":billing==="monthly"?"pix_automatic":"pix"});
  return response.data;
}
export function applyCheckoutCoupon(pricing,quote,plan,billing) {
  if (!quote || quote.plan!==plan || quote.billing!==billing || quote.percent!==5 ||
      !Number.isSafeInteger(quote.listTotalCents) || !Number.isSafeInteger(quote.couponDiscountCents) ||
      quote.couponDiscountCents!==Math.round(quote.listTotalCents*.05) ||
      quote.discountedTotalCents!==quote.listTotalCents-quote.couponDiscountCents ||
      quote.listTotalCents!==Math.round(pricing.total*100)) return pricing;
  return {...pricing,total:quote.discountedTotalCents/100,monthlyEquivalent:quote.discountedTotalCents/(pricing.annual?1200:100),couponDiscount:quote.couponDiscountCents/100,couponCode:quote.code};
}
