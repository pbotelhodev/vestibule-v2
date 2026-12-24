const {test}=require("node:test");
const assert=require("node:assert/strict");
const {checkoutQuote}=require("../src/services/CheckoutQuoteService");
const user={id:"buyer",status:"ACTIVE"};
const db={staffAccess:{findFirst:async query=>{
  const where=query.where;
  assert.equal(where.role,"SALES");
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
});
test("unavailable seller, invalid plan/body, and inactive buyer rejected",async()=>{
  const missing={staffAccess:{findFirst:async()=>null}};
  await assert.rejects(checkoutQuote(missing,{plan:"pro",billing:"annual",code:"NOPE"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:"free",billing:"annual",code:"VENDEDOR_1"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:["pro"],billing:"annual",code:"VENDEDOR_1"},user),{statusCode:400});
  await assert.rejects(checkoutQuote(db,{plan:"pro",billing:"annual",code:"VENDEDOR_1"},null),{statusCode:401});
});
