ALTER TABLE "StaffAccess" DROP CONSTRAINT "StaffAccess_promo_code_check";
-- Historical CouponRedemption records are immutable snapshots; only future code eligibility changes.
UPDATE "StaffAccess" SET "promoCode"=NULL, "commissionBps"=0 WHERE NOT ('AFFILIATE'::"StaffRole" = ANY("roles"));
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_promo_code_check" CHECK (
  ('AFFILIATE'::"StaffRole" = ANY("roles") AND "promoCode" IS NOT NULL AND "promoCode" ~ '^[A-Z0-9_-]{1,64}$')
  OR (NOT ('AFFILIATE'::"StaffRole" = ANY("roles")) AND "promoCode" IS NULL AND "commissionBps" = 0)
);
