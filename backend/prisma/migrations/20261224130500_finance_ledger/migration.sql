CREATE TYPE "BillingInvoiceStatus" AS ENUM ('PENDING','CONFIRMED','REFUNDED','CANCELED');
ALTER TABLE "CouponRedemption" ADD COLUMN "settledAt" TIMESTAMP(3), ADD COLUMN "settlementRef" TEXT;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_settlement_check" CHECK (("settledAt" IS NULL) = ("settlementRef" IS NULL));
CREATE TABLE "BillingInvoice" (
 "id" TEXT NOT NULL, "paymentRef" TEXT NOT NULL, "accountId" TEXT NOT NULL,
 "description" TEXT NOT NULL, "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
 "paymentMethod" TEXT, "billing" TEXT, "status" "BillingInvoiceStatus" NOT NULL DEFAULT 'PENDING',
 "dueAt" TIMESTAMP(3), "paidAt" TIMESTAMP(3), "refundedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BillingInvoice_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "BillingInvoice_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "BillingInvoice_paid_check" CHECK (("status" IN ('CONFIRMED','REFUNDED')) = ("paidAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "BillingInvoice_paymentRef_key" ON "BillingInvoice"("paymentRef");
CREATE INDEX "BillingInvoice_status_dueAt_idx" ON "BillingInvoice"("status","dueAt");
CREATE INDEX "BillingInvoice_accountId_createdAt_idx" ON "BillingInvoice"("accountId","createdAt");
CREATE INDEX "BillingInvoice_paidAt_idx" ON "BillingInvoice"("paidAt");
-- Import verified coupon history only, never infer payments from current plan fields.
INSERT INTO "BillingInvoice" ("id","paymentRef","accountId","description","amountCents","billing","paymentMethod","status","paidAt","createdAt","updatedAt")
SELECT 'coupon-'||"id","paymentRef","buyerId",'Vestibule '||"plan"::text,"paidCents","billing","paymentMethod","status"::text::"BillingInvoiceStatus","createdAt","createdAt","createdAt" FROM "CouponRedemption";
