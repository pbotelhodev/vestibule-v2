const { normalizePromoCode, findMonthlyCoupon }=require("./CheckoutQuoteService");
const {hasStaffRole}=require("./staffRoles");
const {writeVerifiedInvoice}=require("./StaffFinanceService");
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const maxCents=2147483647; // Prisma Int limits.
const cleanId=(v,max=120)=>typeof v==="string"&&v.length>0&&v.length<=max&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
const intIn=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;

function calculateCommissionCents(paidCents,commissionBps){
  if(!intIn(paidCents,1,maxCents)||!intIn(commissionBps,0,10000))throw fail("Valor ou comissão inválidos.");
  return Math.round(paidCents*commissionBps/10000);
}

function readConfirmedPayment(input){
  if(!input||typeof input!=="object"||Array.isArray(input))throw fail("Pagamento inválido.");
  const {paymentRef,buyerId,sellerId,paidCents,billing,paymentMethod}=input;
  // These fields must come from trusted server-side payment intent data, never from browser payloads.
  const promoCode=normalizePromoCode(input.promoCode);
  const plan=typeof input.plan==="string"?input.plan.toUpperCase():null;
  if(!cleanId(paymentRef,240)||!cleanId(buyerId)||!cleanId(sellerId)||buyerId===sellerId||
    !promoCode||!["PRO","PREMIUM"].includes(plan)||!["monthly","annual"].includes(billing)||
    !["card","pix","pix_automatic"].includes(paymentMethod)||(paymentMethod==="pix_automatic"&&billing!=="monthly")||
    !intIn(paidCents,1,maxCents))throw fail("Dados de pagamento confirmado inválidos.");
  return {paymentRef,buyerId,sellerId,promoCode,plan,billing,paidCents,paymentMethod};
}

function samePayment(previous,data){
  for(const key of ["paymentRef","buyerId","sellerId","promoCode","plan","billing","paidCents","paymentMethod"]){
    if(previous[key]!==data[key])throw fail("A referência já está vinculada a outro pagamento.",409);
  }
  return previous;
}

/**
 * INTERNAL integration point for a later, authenticated and verified payment webhook.
 * Caller must verify payment status, amount and the server-owned original attribution,
 * using resolveCheckoutAttribution at payment creation. paymentRef must be unique across providers.
 * It is deliberately not exposed as a route. Checkout quotes never call this function.
 * The current commission rate is snapshotted on the first confirmed payment, not on retries.
 * We retain the originally attributed seller ID/code even if the code is later renamed,
 * transferred, or disabled; otherwise admin changes could rewrite who earned commission.
 */
async function recordConfirmedRedemption(db,confirmedPayment){
  const data=readConfirmedPayment(confirmedPayment);
  const record=async tx=>{
    const previous=await tx.couponRedemption.findUnique({where:{paymentRef:data.paymentRef}});
    if(previous)return samePayment(previous,data);
    const seller=await tx.staffAccess.findUnique({where:{studentId:data.sellerId},select:{studentId:true,linkedStudentId:true,commissionBps:true}});
    const buyer=await tx.student.findUnique({where:{id:data.buyerId},select:{id:true,role:true}});
    if(!seller||!buyer||buyer.role!=="STUDENT")throw fail("Atribuição do pagamento não encontrada.",404);
    const recurring=data.billing==="monthly";
    const original=recurring?await findMonthlyCoupon(tx,data.buyerId):null;
    if(original&&(original.sellerId!==data.sellerId||original.promoCode!==data.promoCode))throw fail("Cupom recorrente já vinculado ao cliente.",409);
    // Once a discounted automatic Pix has been paid, switching mandates or
    // payment methods must never generate another acquisition commission.
    const previousPix=original?await tx.couponRedemption.findFirst({
      where:{buyerId:data.buyerId,billing:"monthly",paymentMethod:"pix_automatic"},
      select:{id:true}
    }):null;
    const suppressCommission=seller.linkedStudentId===data.buyerId||(recurring&&Boolean(previousPix|| (original&&data.paymentMethod==="pix_automatic")));
    const commissionBps=suppressCommission?0:seller.commissionBps;
    const commissionCents=calculateCommissionCents(data.paidCents,commissionBps);
    const row=await tx.couponRedemption.create({data:{...data,commissionBps,commissionCents,status:"CONFIRMED"}});
    const invoice=await writeVerifiedInvoice(tx,{paymentRef:data.paymentRef,accountId:data.buyerId,description:"Vestibule "+data.plan,amountCents:data.paidCents,paymentMethod:data.paymentMethod,billing:data.billing,status:"CONFIRMED",paidAt:row.createdAt});
    if(invoice.status==="CANCELED")throw fail("Cobrança cancelada.",409);
    if(invoice.status==="REFUNDED")return tx.couponRedemption.update({where:{paymentRef:data.paymentRef},data:{status:"REFUNDED",refundRecordedAt:new Date(),refundSeenAt:null}});
    return row;
  };
  // Idempotent on duplicate provider notification, including concurrent delivery.
  for(let attempt=0;attempt<4;attempt++){
    try{return await db.$transaction(record,{isolationLevel:"Serializable"});}
    catch(error){
      if(error.code==="P2002"||error.code==="P2034"){
        const previous=await db.couponRedemption.findUnique({where:{paymentRef:data.paymentRef}});
        if(previous)return samePayment(previous,data);
        if(error.code==="P2034"&&attempt<3)continue;
        throw fail("Conflito ao registrar pagamento confirmado. Tente novamente.",409);
      }
      throw error;
    }
  }
}

// Another server-only integration point, for a verified full refund notification.
// Refunds remain in the ledger but are excluded from confirmed sales and earnings.
async function markRefundedRedemption(db,paymentRef){
  if(!cleanId(paymentRef,240))throw fail("Referência de pagamento inválida.");
  return db.$transaction(async tx=>{
    const result=await tx.couponRedemption.updateMany({where:{paymentRef,status:"CONFIRMED"},data:{status:"REFUNDED",refundRecordedAt:new Date(),refundSeenAt:null}});
    if(result.count>0){
      const invoice=await tx.billingInvoice.findUnique({where:{paymentRef}});
      if(!invoice)throw fail("Cobrança original não encontrada.",409);
      await writeVerifiedInvoice(tx,{...invoice,status:"REFUNDED",refundedAt:new Date()});
    }
    return {refunded:result.count>0};
  },{isolationLevel:"Serializable"});
}

function commissionPagination(query={}){
  if(!query||typeof query!=="object"||Array.isArray(query))throw fail("Filtros inválidos.");
  const integer=(v,defaultValue,max)=>v==null||v===""?defaultValue:typeof v!=="string"&&typeof v!=="number"?null:/^\d+$/.test(String(v))&&Number(v)>=1&&Number(v)<=max?Number(v):null;
  const page=integer(query.page,1,1000000),pageSize=integer(query.pageSize,20,100);
  if(!page||!pageSize|| (query.search!=null&&typeof query.search!=="string") || (query.sellerId!=null&&query.sellerId!==""&&!cleanId(query.sellerId)))throw fail("Filtros inválidos.");
  return {page,pageSize,skip:(page-1)*pageSize,take:pageSize,search:(query.search||"").trim().slice(0,100),sellerId:query.sellerId||null};
}

const selectEntry={
  id:true,promoCode:true,plan:true,billing:true,paidCents:true,commissionBps:true,commissionCents:true,createdAt:true,
  buyer:{select:{name:true,email:true}},
  seller:{select:{studentId:true,username:true,student:{select:{name:true}}}}
};

function maskBuyerEmail(email){
  if(typeof email!=="string")return null;
  const at=email.lastIndexOf("@");
  if(at<1)return "•••";
  const [local,domain]=[email.slice(0,at),email.slice(at+1)];
  const dot=domain.lastIndexOf(".");
  const suffix=dot>0?domain.slice(dot):"";
  return local.slice(0,1)+"•••@"+domain.slice(0,1)+"•••"+suffix;
}

const contains=search=>({contains:search,mode:"insensitive"});
async function listCommissions(db,staff,query={},own=false){
  const id=staff?.studentId;
  if(!id||!staff.active||staff.removedAt||(!own&&!hasStaffRole(staff,"ADMIN"))||(own&&!hasStaffRole(staff,"AFFILIATE")))throw fail("Acesso não autorizado.",403);
  const p=commissionPagination(query);
  // Never let query parameters widen affiliate scope, even accidentally.
  if(own&&p.sellerId&&p.sellerId!==id)throw fail("Acesso não autorizado.",403);
  const where={status:"CONFIRMED"};
  if(own||p.sellerId)where.sellerId=own?id:p.sellerId;
  if(p.search){
    where.OR=[{promoCode:contains(p.search)},{buyer:{is:{name:contains(p.search)}}}];
    if(!own)where.OR.push({buyer:{is:{email:contains(p.search)}}},{seller:{is:{username:contains(p.search)}}},{seller:{is:{student:{is:{name:contains(p.search)}}}}});
  }
  let coupon=null;
  if(own){
    const current=await db.staffAccess.findUnique({where:{studentId:id},select:{active:true,role:true,roles:true,removedAt:true,promoCode:true,commissionBps:true,student:{select:{status:true}}}});
    if(!current?.active||current.removedAt||!hasStaffRole(current,"AFFILIATE")||current.student?.status!=="ACTIVE")throw fail("Acesso não autorizado.",403);
    coupon={code:current.promoCode??null,commissionBps:current.commissionBps,active:current.active&&Boolean(current.promoCode)};
  }

  const [rows,aggregate]=await db.$transaction([
    db.couponRedemption.findMany({where,select:selectEntry,skip:p.skip,take:p.take,orderBy:[{createdAt:"desc"},{id:"desc"}]}),
    db.couponRedemption.aggregate({where,_count:{_all:true},_sum:{paidCents:true,commissionCents:true}})
  ],{isolationLevel:"RepeatableRead"});
  // Construct exact output explicitly. No raw payment reference, credentials or student metadata.
  const items=rows.map(row=>({
    id:row.id,promoCode:row.promoCode,plan:row.plan,billing:row.billing,paidCents:row.paidCents,
    commissionBps:row.commissionBps,commissionCents:row.commissionCents,createdAt:row.createdAt,
    buyer:{name:row.buyer?.name??null,email:own?maskBuyerEmail(row.buyer?.email):row.buyer?.email??null},
    seller:{studentId:row.seller?.studentId??null,username:row.seller?.username??null,name:row.seller?.student?.name??null}
  }));
  const total=aggregate._count._all;
  return {items,total,page:p.page,pageSize:p.pageSize,totals:{confirmedCount:total,paidCents:aggregate._sum.paidCents??0,commissionCents:aggregate._sum.commissionCents??0},coupon};
}
module.exports={recordConfirmedRedemption,markRefundedRedemption,calculateCommissionCents,listCommissions,commissionPagination};
