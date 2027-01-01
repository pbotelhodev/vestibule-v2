-- Add compatibility storage without changing active coupons or historical orders.
BEGIN;
SET LOCAL lock_timeout = '1s';
ALTER TABLE "StaffAccess" ADD COLUMN "legacyPromoCode" TEXT;
CREATE UNIQUE INDEX "StaffAccess_legacyPromoCode_key" ON "StaffAccess"("legacyPromoCode");
COMMIT;