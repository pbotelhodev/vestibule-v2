const {test}=require("node:test");
const assert=require("node:assert/strict");
const {BUYER_DISCOUNT_PERCENT,promoSuffix,couponBase,promoCodeAvailable}=require("../src/services/PromoCodePolicy");
test("automatic codes use the customer discount independent of commission, with aliases reserved",async()=>{
  assert.equal(BUYER_DISCOUNT_PERCENT,5);
  assert.equal(couponBase("pedro") + promoSuffix,"PEDRO5");
  const tx={staffAccess:{findUnique:async({where})=>where.promoCode==="PEDRO5"||where.legacyPromoCode==="PEDRO10"?{studentId:"pedro"}:null}};
  assert.equal(await promoCodeAvailable(tx,"PEDRO5","other"),false);
  assert.equal(await promoCodeAvailable(tx,"PEDRO10","other"),false);
  assert.equal(await promoCodeAvailable(tx,"PEDRO5","pedro"),true);
  assert.equal(await promoCodeAvailable(tx,"PEDRO10","pedro"),true);
  assert.equal(await promoCodeAvailable(tx,"ANOTHER5","other"),true);
});
test("legacy migration renames only exact generated codes, protects custom codes, and rejects collisions",()=>{
  const {planLegacyCouponChanges}=require("../scripts/migrateAffiliateCouponSuffix.cjs");
  const pedro={studentId:"pedro",username:"pedro",promoCode:"PEDRO10",legacyPromoCode:null,commissionBps:1000,roles:["AFFILIATE"]};
  const custom={...pedro,studentId:"custom",username:"custom",promoCode:"CUSTOMPROMO"};
  assert.deepEqual(planLegacyCouponChanges([pedro,custom]),[{studentId:"pedro",old:"PEDRO10",preferred:"PEDRO5",commissionBps:1000,staged:false}]);
  assert.equal(planLegacyCouponChanges([{...pedro,legacyPromoCode:"PEDRO5"},custom])[0].staged,true);
  assert.deepEqual(planLegacyCouponChanges([{...pedro,promoCode:"PEDRO5",legacyPromoCode:"PEDRO10"},custom]),[]);
  assert.throws(()=>planLegacyCouponChanges([pedro,{...custom,legacyPromoCode:"PEDRO5"}]),/reserved/);
});
test("rolling clients can reserve migrated aliases and only tolerate explicitly missing columns",async()=>{
  const validation=Object.assign(new Error("Unknown argument legacyPromoCode"),{name:"PrismaClientValidationError"});
  const tx={staffAccess:{findUnique:async({where})=>{if(where.legacyPromoCode)throw validation;return null;}},$queryRawUnsafe:async(sql,...args)=>{
    if(sql.includes("pg_attribute")){assert.deepEqual(args,['"StaffAccess"','legacyPromoCode']);return [{present:true}];}
    assert.ok(sql.includes("$1"));assert.equal(args[0],"PEDRO10");return [{studentId:"pedro"}];
  }};
  assert.equal(await promoCodeAvailable(tx,"PEDRO10","other"),false);
  tx.$queryRawUnsafe=async(sql)=>{assert.ok(sql.includes("pg_attribute"));return [{present:false}];};
  assert.equal(await promoCodeAvailable(tx,"PEDRO10","other"),true);
  tx.$queryRawUnsafe=async()=>{throw Object.assign(new Error("offline"),{code:"P1001"});};
  await assert.rejects(()=>promoCodeAvailable(tx,"PEDRO10","other"),/offline/);
});