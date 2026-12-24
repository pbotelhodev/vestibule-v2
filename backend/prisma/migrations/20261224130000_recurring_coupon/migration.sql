ALTER TABLE "CouponRedemption" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_paymentMethod_check" CHECK ("paymentMethod" IS NULL OR ("paymentMethod" IN ('card','pix','pix_automatic') AND ("paymentMethod" <> 'pix_automatic' OR "billing" = 'monthly')));
CREATE INDEX "CouponRedemption_buyerId_billing_paymentMethod_createdAt_idx" ON "CouponRedemption" ("buyerId", "billing", "paymentMethod", "createdAt");
