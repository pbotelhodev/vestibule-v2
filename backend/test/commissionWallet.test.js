const {test}=require("node:test");
const assert=require("node:assert/strict");
const {MINIMUM,period,quantities,ownWallet,acknowledgeRefunds,requestPayout,adminWallets,settlePayout}=require("../src/services/CommissionWalletService");
test("month closes at midnight in Brasilia, not UTC",()=>{
 assert.equal(period(new Date("2027-01-01T02:59:59Z")).cycle,"2026-12");
 assert.equal(period(new Date("2027-01-01T03:00:00Z")).cycle,"2027-01");
 assert.equal(period(new Date("2027-01-01T03:00:00Z")).next.toISOString(),"2027-02-01T03:00:00.000Z");
});
test("minimum applies to net closed-month amount, including prior paid refunds",()=>{
 assert.equal(MINIMUM,5000);
 let q=quantities(9000,6000,1001,null);assert.equal(q.eligibleCents,4999);assert.equal(q.canRequest,false);assert.equal(q.balanceCents,7999);
 q=quantities(9000,6000,1000,null);assert.equal(q.eligibleCents,5000);assert.equal(q.canRequest,true);assert.equal(q.currentMonthCents,3000);
 q=quantities(3000,3000,6000,null);assert.equal(q.balanceCents,-3000);assert.equal(q.canRequest,false);
 assert.equal(quantities(12000,11000,0,{status:"PAID"}).canRequest,false);
});
test("wallet routes gate non-affiliates and non-admins before querying",async()=>{
 const staff={studentId:"foo",active:true,roles:["SALES"]};
 for(const fn of [ownWallet,requestPayout,acknowledgeRefunds,adminWallets])await assert.rejects(fn({},staff),{status:403});
 await assert.rejects(settlePayout({},staff,"seller",{}),{status:403});
 const affiliate={...staff,roles:["AFFILIATE"]};
 await assert.rejects(adminWallets({},affiliate),{status:403});
 await assert.rejects(settlePayout({},affiliate,"seller",{}),{status:403});
});
