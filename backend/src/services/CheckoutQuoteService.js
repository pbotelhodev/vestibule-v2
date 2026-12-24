const prices = Object.freeze({pro:2490,premium:4490});
const promoPercent = 5;
const quoteError = (message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const normalizePromoCode = value => {
  if (typeof value !== "string") return null;
  const code=value.trim().toUpperCase();
  return /^[A-Z0-9_-]{1,64}$/.test(code)?code:null;
};
async function checkoutQuote(db, body, student) {
  if (!student?.id || student.status !== "ACTIVE") throw quoteError("Sessão inválida.",401);
  if (!body || typeof body!=="object" || Array.isArray(body) || (typeof body.plan!=="string" || !Object.hasOwn(prices,body.plan)) || !["monthly","annual"].includes(body.billing)) throw quoteError("Plano ou periodicidade inválidos.");
  const code=normalizePromoCode(body.code);
  if (!code) throw quoteError("Informe um cupom válido.");
  const seller=await db.staffAccess.findFirst({
    where:{promoCode:{equals:code,mode:"insensitive"},role:"SALES",active:true,student:{is:{status:"ACTIVE"}}},
    select:{studentId:true},
  });
  if (!seller) throw quoteError("Cupom inválido ou indisponível.");
  const listTotalCents=prices[body.plan]*(body.billing==="annual"?10:1);
  const couponDiscountCents=Math.round(listTotalCents*promoPercent/100);
  return {plan:body.plan,billing:body.billing,code,percent:promoPercent,listTotalCents,totalCents:listTotalCents,couponDiscountCents,discountedTotalCents:listTotalCents-couponDiscountCents};
}
module.exports={checkoutQuote,normalizePromoCode};
