ALTER TABLE "CouponRedemption" ADD COLUMN "recoveredAt" TIMESTAMP(3), ADD COLUMN "recoveryRef" TEXT;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_recovery_check" CHECK (
("recoveredAt" IS NULL AND "recoveryRef" IS NULL) OR
("recoveredAt" IS NOT NULL AND "recoveryRef" IS NOT NULL AND "status" = 'REFUNDED' AND "settledAt" IS NOT NULL)
);
