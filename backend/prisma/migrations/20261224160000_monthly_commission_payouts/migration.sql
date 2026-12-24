ALTER TABLE "CouponRedemption" ADD COLUMN "refundRecordedAt" TIMESTAMP(3), ADD COLUMN "refundSeenAt" TIMESTAMP(3);
UPDATE "CouponRedemption" c SET "refundRecordedAt" = b."refundedAt" FROM "BillingInvoice" b WHERE c."paymentRef"=b."paymentRef" AND c."status"='REFUNDED';
CREATE TYPE "CommissionPayoutStatus" AS ENUM ('REQUESTED','PAID','CANCELED');
CREATE TABLE "CommissionPayout" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "sellerId" TEXT NOT NULL REFERENCES "StaffAccess"("studentId") ON DELETE RESTRICT ON UPDATE CASCADE,
  "cycle" TEXT NOT NULL,
  "status" "CommissionPayoutStatus" NOT NULL DEFAULT 'REQUESTED',
  "grossCents" INTEGER NOT NULL CHECK ("grossCents">=0),
  "deductionCents" INTEGER NOT NULL CHECK ("deductionCents">=0),
  "netCents" INTEGER NOT NULL CHECK ("netCents">=5000 AND "netCents"="grossCents"-"deductionCents"),
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" TIMESTAMP(3),
  "settlementRef" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CommissionPayout_paid_check" CHECK (("status"='PAID')=("paidAt" IS NOT NULL AND "settlementRef" IS NOT NULL))
);
CREATE UNIQUE INDEX "CommissionPayout_sellerId_cycle_key" ON "CommissionPayout"("sellerId","cycle");
CREATE INDEX "CommissionPayout_cycle_status_idx" ON "CommissionPayout"("cycle","status");
