const BUYER_DISCOUNT_PERCENT = 5;
const promoSuffix = String(BUYER_DISCOUNT_PERCENT);
const couponBase = username => String(username??"").toUpperCase().replace(/[^A-Z0-9]/g,"")||"COLAB";
// On rolling updates, the generated client can lag the additive migration.
// The fallback is only for a missing field/column, not connectivity or other DB errors.
async function legacyOwnerDuringRollout(db,code,error){
  const missingClientField=error?.name==="PrismaClientValidationError"&&/Unknown argument [`'"]?legacyPromoCode/.test(error.message);
  if(!missingClientField)throw error;
  // Check schema metadata before selecting the column, so PostgreSQL never
  // aborts a coupon-creation transaction with an undefined-column query.
  const state=await db.$queryRawUnsafe('SELECT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass($1) AND attname=$2 AND NOT attisdropped) AS present','"StaffAccess"','legacyPromoCode');
  if(!state[0]?.present)return null;
  const rows=await db.$queryRawUnsafe('SELECT "studentId" FROM "StaffAccess" WHERE "legacyPromoCode" = $1 LIMIT 1',code);
  return rows[0]??null;
}
// Each existing alias is reserved, even while an affiliate is inactive or removed.
async function promoCodeAvailable(tx,code,studentId){
  const primary=await tx.staffAccess.findUnique({where:{promoCode:code},select:{studentId:true}});
  if(primary&&primary.studentId!==studentId)return false;
  const legacy=await tx.staffAccess.findUnique({where:{legacyPromoCode:code},select:{studentId:true}}).catch(error=>legacyOwnerDuringRollout(tx,code,error));
  return !legacy||legacy.studentId===studentId;
}
module.exports={BUYER_DISCOUNT_PERCENT,promoSuffix,couponBase,promoCodeAvailable,legacyOwnerDuringRollout};