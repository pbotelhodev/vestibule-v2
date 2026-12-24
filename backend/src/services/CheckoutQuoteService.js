const prices = Object.freeze({pro:2490,premium:4490});
const promoPercent = 5;
const quoteError = (message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const normalizePromoCode = value => {
  if (typeof value !== "string") return null;
  const code=value.trim().toUpperCase();
  return /^[A-Z0-9_-]{1,64}$/.test(code)?code:null;
};

// Server-only lookup for checkout pricing and future payment attribution.
// This never creates a redemption: a quote is not a sale.
async function resolveCouponSeller(db, code, buyerId) {
  const normalized=normalizePromoCode(code);
  if (!normalized) throw quoteError("Informe um cupom válido.");
  const seller=await db.staffAccess.findFirst({
    where:{promoCode:{equals:normalized,mode:"insensitive"},roles:{has:"AFFILIATE"},active:true,removedAt:null,student:{is:{status:"ACTIVE"}}},
    select:{studentId:true,linkedStudentId:true},
  });
  if (!seller) throw quoteError("Cupom inválido ou indisponível.");
  if (seller.studentId===buyerId||seller.linkedStudentId===buyerId) throw quoteError("Não é possível utilizar seu próprio cupom.");
  return {sellerId:seller.studentId,promoCode:normalized};
}

// The payment provider must use this same server-side lookup when creating monthly charges.
const recurringMethods=["card","pix_automatic"];
async function findMonthlyCoupon(db,buyerId){
  return db.couponRedemption.findFirst({
    where:{buyerId,billing:"monthly",paymentMethod:{in:recurringMethods}},
    orderBy:[{createdAt:"asc"},{id:"asc"}],
    select:{sellerId:true,promoCode:true,paymentMethod:true},
  });
}
async function resolveCheckoutAttribution(db,{code,billing,paymentMethod},buyerId){
  if(billing==="monthly"){
    const original=await findMonthlyCoupon(db,buyerId);
    if(original)return {sellerId:original.sellerId,promoCode:original.promoCode,retained:true};
  }
  if(code==null||code==="")return null;
  return {...await resolveCouponSeller(db,code,buyerId),retained:false};
}
async function checkoutQuote(db, body, student) {
  if (!student?.id || student.status !== "ACTIVE") throw quoteError("Sessão inválida.",401);
  if (!body || typeof body!=="object" || Array.isArray(body) || (typeof body.plan!=="string" || !Object.hasOwn(prices,body.plan)) || !["monthly","annual"].includes(body.billing)) throw quoteError("Plano ou periodicidade inválidos.");
  const paymentMethod=body.paymentMethod ?? (body.billing==="monthly"?"pix_automatic":"pix");
  if(!["card","pix","pix_automatic"].includes(paymentMethod)|| (paymentMethod==="pix_automatic"&&body.billing!=="monthly"))throw quoteError("Forma de pagamento inválida.");
  const attribution=await resolveCheckoutAttribution(db,{...body,paymentMethod},student.id);
  if(!attribution)return null;
  const {promoCode:code,retained}=attribution;
  const listTotalCents=prices[body.plan]*(body.billing==="annual"?10:1);
  const couponDiscountCents=Math.round(listTotalCents*promoPercent/100);
  return {plan:body.plan,billing:body.billing,code,percent:promoPercent,listTotalCents,totalCents:listTotalCents,couponDiscountCents,discountedTotalCents:listTotalCents-couponDiscountCents,retained,recurring:body.billing==="monthly"&&(retained||recurringMethods.includes(paymentMethod))};
}
module.exports={checkoutQuote,normalizePromoCode,resolveCouponSeller,resolveCheckoutAttribution,findMonthlyCoupon};
