ALTER TABLE "InstitutionProfile"
  ADD COLUMN "pricingMode" TEXT NOT NULL DEFAULT 'PER_STUDENT',
  ADD COLUMN "fixedAnnualCents" INTEGER,
  ADD COLUMN "discountBasisPoints" INTEGER,
  ADD COLUMN "discountCents" INTEGER;
ALTER TABLE "InstitutionProfile" ADD CONSTRAINT "institution_pricing_mode_valid" CHECK (
  ("pricingMode" = 'PER_STUDENT' AND "fixedAnnualCents" IS NULL)
  OR ("pricingMode" = 'FIXED_ANNUAL' AND "billingCycle" IS NOT NULL AND "billingCycle" = 'annual' AND "fixedAnnualCents" IS NOT NULL AND "fixedAnnualCents" >= 0 AND "pricePerStudentCents" IS NULL AND "discountBasisPoints" IS NULL AND "discountCents" IS NULL)
), ADD CONSTRAINT "institution_pricing_discount_valid" CHECK (
  ("discountBasisPoints" IS NULL OR "discountBasisPoints" BETWEEN 0 AND 10000)
  AND ("discountCents" IS NULL OR "discountCents" >= 0)
  AND ("discountBasisPoints" IS NULL OR "discountCents" IS NULL)
);