ALTER TABLE "StaffAccess" DROP CONSTRAINT "StaffAccess_sales_code";
ALTER TABLE "StaffAccess"
  ADD COLUMN "username" TEXT,
  ADD COLUMN "passwordHash" TEXT,
  ADD COLUMN "commissionBps" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX "StaffAccess_username_key" ON "StaffAccess"("username");
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_promo_code_check" CHECK (
  ("role" IN ('SALES','AFFILIATE') AND "promoCode" IS NOT NULL AND "promoCode" ~ '^[A-Z0-9_-]{1,64}$') OR
  ("role" NOT IN ('SALES','AFFILIATE') AND "promoCode" IS NULL AND "commissionBps" = 0)
);
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_commission_check" CHECK ("commissionBps" BETWEEN 0 AND 10000);
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_username_check" CHECK ("username" IS NULL OR ("username" = LOWER("username") AND "username" ~ '^[a-z0-9._-]{3,64}$'));
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_credentials_check" CHECK (("username" IS NULL AND "passwordHash" IS NULL) OR ("username" IS NOT NULL AND "passwordHash" IS NOT NULL));

CREATE TABLE "StaffSession" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StaffSession_tokenHash_key" ON "StaffSession"("tokenHash");
CREATE INDEX "StaffSession_studentId_idx" ON "StaffSession"("studentId");
CREATE INDEX "StaffSession_expiresAt_idx" ON "StaffSession"("expiresAt");
ALTER TABLE "StaffSession" ADD CONSTRAINT "StaffSession_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StaffAccess"("studentId") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CouponRedemptionStatus" AS ENUM ('CONFIRMED','REFUNDED');
CREATE TABLE "CouponRedemption" (
  "id" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "buyerId" TEXT NOT NULL,
  "paymentRef" TEXT NOT NULL,
  "promoCode" TEXT NOT NULL,
  "plan" "Plan" NOT NULL,
  "billing" TEXT NOT NULL,
  "paidCents" INTEGER NOT NULL,
  "commissionBps" INTEGER NOT NULL,
  "commissionCents" INTEGER NOT NULL,
  "status" "CouponRedemptionStatus" NOT NULL DEFAULT 'CONFIRMED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CouponRedemption_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CouponRedemption_cents_check" CHECK ("paidCents" > 0 AND "commissionBps" BETWEEN 0 AND 10000 AND "commissionCents" BETWEEN 0 AND "paidCents"),
  CONSTRAINT "CouponRedemption_billing_check" CHECK ("billing" IN ('monthly','annual')),
  CONSTRAINT "CouponRedemption_no_self_referral" CHECK ("sellerId" <> "buyerId")
);
CREATE UNIQUE INDEX "CouponRedemption_paymentRef_key" ON "CouponRedemption"("paymentRef");
CREATE INDEX "CouponRedemption_sellerId_createdAt_idx" ON "CouponRedemption"("sellerId","createdAt");
CREATE INDEX "CouponRedemption_buyerId_idx" ON "CouponRedemption"("buyerId");
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "StaffAccess"("studentId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
