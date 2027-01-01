const {test}=require("node:test");
const assert=require("node:assert/strict");
const {checkoutQuote,resolveCouponSeller}=require("../src/services/CheckoutQuoteService");
const user={id:"buyer",status:"ACTIVE"};
const db={couponRedemption:{findFirst:async()=>null},staffAccess:{findFirst:async query=>{
  const where=query.where;
  assert.deepEqual(where.roles,{has:"AFFILIATE"}); assert.equal(where.removedAt,null);
  assert.equal(where.active,true);
  assert.deepEqual(where.student,{is:{status:"ACTIVE"}});
  assert.deepEqual(where.promoCode,{equals:"VENDEDOR_1",mode:"insensitive"});
  return {studentId:"seller"};
}}};
test("exact normalized coupon discounts full month and annual 10x pricing",async()=>{
  const monthly=await checkoutQuote(db,{plan:"pro",billing:"monthly",code:" vendedor_1 "},user);
  assert.deepEqual([monthly.listTotalCents,monthly.couponDiscountCents,monthly.discountedTotalCents],[2490,125,2365]);
  const annual=await checkoutQuote(db,{plan:"premium",billing:"annual",code:"VENDEDOR_1"},user);
  assert.deepEqual([annual.listTotalCents,annual.couponDiscountCents,annual.discountedTotalCents],[44900,2245,42655]);
  assert.equal(annual.sellerId,undefined);
  assert.equal(annual.commissionBps,undefined);
  assert.deepEqual(await resolveCouponSeller(db," vendedor_1 ",user.id),{sellerId:"seller",promoCode:"VENDEDOR_1"});
});
test("unavailable seller, invalid plan/body, inactive buyer and self-referral rejected",async()=>{
  const missing={staffAccess:{findFirst:async()=>null}};
  await assert.rejects(checkoutQuote(missing,{plan:"pro",billing:"annual",code:"NOPE"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:"free",billing:"annual",code:"VENDEDOR_1"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:["pro"],billing:"annual",code:"VENDEDOR_1"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:"pro",billing:"annual",code:"VENDEDOR_1"},null),{statusCode:401});
  await assert.rejects(checkoutQuote(db,{plan:"pro",billing:"annual",code:"VENDEDOR_1"},{id:"seller",status:"ACTIVE"}),{statusCode:400});
});

test("monthly coupon retains discount after cancellation, reactivation or payment method switch",async()=>{
  const stored={couponRedemption:{findFirst:async({where})=>{
    assert.equal(where.buyerId,"buyer");
    assert.equal(where.billing,"monthly");
    return {sellerId:"seller",promoCode:"OLD_CODE",paymentMethod:"pix_automatic"};
  }},staffAccess:{findFirst:async()=>{throw Error("original coupon no longer needs an active seller");}}};
  for(const paymentMethod of ["card","pix_automatic","pix"]){
    const quote=await checkoutQuote(stored,{plan:"premium",billing:"monthly",paymentMethod,code:"OTHER"},user);
    assert.equal(quote.code,"OLD_CODE");
    assert.equal(quote.retained,true);
    assert.equal(quote.recurring,true);
    assert.equal(quote.discountedTotalCents,4265);
  }
  assert.equal(await checkoutQuote(stored,{plan:"premium",billing:"annual",paymentMethod:"card"},user),null);
  assert.equal(await checkoutQuote(db,{plan:"premium",billing:"monthly",paymentMethod:"card"},user),null);
  await assert.rejects(checkoutQuote(db,{plan:"premium",billing:"annual",paymentMethod:"pix_automatic",code:"VENDEDOR_1"},user),{statusCode:400});
});

test("a linked student's account cannot redeem its own affiliate coupon",async()=>{
  const self={staffAccess:{findFirst:async query=>{assert.equal(query.select.linkedStudentId,true);return {studentId:"seller",linkedStudentId:user.id};}}};
  await assert.rejects(resolveCouponSeller(self,"VENDEDOR_1",user.id),{statusCode:400});
  assert.deepEqual(await resolveCouponSeller(self,"VENDEDOR_1","other"),{sellerId:"seller",promoCode:"VENDEDOR_1"});
});

test("preferred and legacy affiliate codes give the same 5% discount and 10% commission without rewriting attribution",async()=>{
  const {calculateCommissionCents}=require("../src/services/StaffCommissionService");
  const old="PEDRO10",preferred="PEDRO5";
  const checks=[];
  const seller={studentId:"seller",linkedStudentId:null};
  const mock={couponRedemption:{findFirst:async()=>null},staffAccess:{findFirst:async({where})=>{
    assert.deepEqual(where.roles,{has:"AFFILIATE"});assert.equal(where.removedAt,null);
    assert.equal(where.active,true);assert.deepEqual(where.student,{is:{status:"ACTIVE"}});
    checks.push(where);
    return where.promoCode?.equals===preferred||where.legacyPromoCode?.equals===old?seller:null;
  }}};
  for(const code of [preferred,old]){
    let quote=await checkoutQuote(mock,{plan:"pro",billing:"monthly",code},user);
    assert.equal(quote.code,code);assert.equal(quote.percent,5);assert.equal(quote.discountedTotalCents,2365);
    assert.equal(calculateCommissionCents(quote.discountedTotalCents,1000),237);
    assert.deepEqual(await resolveCouponSeller(mock,code,user.id),{sellerId:"seller",promoCode:code});
  }
  assert.ok(checks.some(x=>x.legacyPromoCode?.equals===old&&x.promoCode?.not===null));
  await assert.rejects(resolveCouponSeller(mock,old,"seller"),{statusCode:400});
  await assert.rejects(resolveCouponSeller(mock,"PEDRO20",user.id),{statusCode:400});
});