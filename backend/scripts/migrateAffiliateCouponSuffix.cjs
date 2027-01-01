const {couponBase,promoSuffix}=require("../src/services/PromoCodePolicy");
const fs=require("node:fs");
const oldCommissionSuffix=bps=>{
  const whole=Math.floor(bps/100);
  const frac=String(bps%100).padStart(2,"0").replace(/0+$/,"");
  return frac?whole+"P"+frac:String(whole);
};
/** Only exact matches for the previously auto-generated format; leave custom codes untouched. */
function planLegacyCouponChanges(rows){
  const reserved=new Map();
  for(const row of rows){
    for(const code of [row.promoCode,row.legacyPromoCode]){
      if(!code)continue;
      const key=code.toUpperCase();
      const previous=reserved.get(key);
      if(previous&&previous!==row.studentId)throw new Error("Existing coupon ownership conflict: "+key);
      reserved.set(key,row.studentId);
    }
  }
  const changes=[];
  for(const row of rows){
    if(!row.roles.includes("AFFILIATE")||!row.promoCode||!row.username)continue;
    const base=couponBase(row.username),suffix=oldCommissionSuffix(row.commissionBps);
    const oldManual=base.slice(0,64-suffix.length)+suffix,oldApproved=base.slice(0,50)+suffix;
    if(![oldManual,oldApproved].includes(row.promoCode))continue;
    const preferred=base.slice(0,64-promoSuffix.length)+promoSuffix;
    if(preferred===row.promoCode||(row.legacyPromoCode&&row.legacyPromoCode!==preferred))continue;
    if(reserved.has(preferred)&&reserved.get(preferred)!==row.studentId)throw new Error("Preferred coupon already reserved: "+preferred);
    reserved.set(preferred,row.studentId);
    changes.push({studentId:row.studentId,old:row.promoCode,preferred,commissionBps:row.commissionBps,staged:row.legacyPromoCode===preferred});
  }
  return changes;
}
async function main(args){
  const apply=args.includes("--apply"),stage=args.includes("--stage");
  if(apply&&stage)throw new Error("Choose stage or apply, not both.");
  const option=name=>args[args.indexOf(name)+1];
  const expected=Number(option("--expected"));
  if(apply||stage){
    if(apply&&!args.includes("--runtime-compatible"))throw new Error("Update and verify alias-aware backend on every serving process before renaming coupons.");
    if(!args.includes("--backup")||!fs.statSync(option("--backup")).isFile()||fs.statSync(option("--backup")).size<1)throw new Error("Provide a verified, non-empty database backup with --backup.");
    if(!args.includes("--expected")||!Number.isSafeInteger(expected)||expected<1)throw new Error("Provide the reviewed expected number of renames with --expected.");
  }
  const db=require("../src/db/prisma");
  try{
    const result=await db.$transaction(async tx=>{
      const rows=await tx.$queryRawUnsafe('SELECT "studentId","username","promoCode","legacyPromoCode","commissionBps","roles"::text[] AS roles FROM "StaffAccess" ORDER BY "studentId"');
      const plan=planLegacyCouponChanges(rows);
      if((apply||stage)&&plan.length!==expected)throw new Error("Unexpected match count: "+plan.length+"; no mutation performed.");
      if(apply||stage){
        await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '1s'");
        for(const entry of plan){
          if(stage&&entry.staged)continue;
          if(apply&&!entry.staged)throw new Error("Stage preferred aliases and verify them before changing primary codes.");
          const count=stage
            ? await tx.$executeRawUnsafe('UPDATE "StaffAccess" SET "legacyPromoCode"=$1, "updatedAt"=NOW() WHERE "studentId"=$2 AND "promoCode"=$3 AND "legacyPromoCode" IS NULL AND "commissionBps"=$4',entry.preferred,entry.studentId,entry.old,entry.commissionBps)
            : await tx.$executeRawUnsafe('UPDATE "StaffAccess" SET "legacyPromoCode"=$1, "promoCode"=$2, "updatedAt"=NOW() WHERE "studentId"=$3 AND "promoCode"=$1 AND "legacyPromoCode"=$2 AND "commissionBps"=$4',entry.old,entry.preferred,entry.studentId,entry.commissionBps);
          if(count!==1)throw new Error("Coupon changed concurrently; entire transaction rolled back.");
        }
      }
      return plan.map(({old,preferred,commissionBps})=>({old,preferred,commissionPercent:commissionBps/100}));
    },{isolationLevel:"Serializable"});
    console.log(JSON.stringify({applied:apply,staged:stage,count:result.length,changes:result},null,2));
  }finally{await db.$disconnect();}
}
if(require.main===module)main(process.argv.slice(2)).catch(error=>{console.error(error.code||"",error.message.split("\n").at(-1));process.exitCode=1;});
module.exports={planLegacyCouponChanges};