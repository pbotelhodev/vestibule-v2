ALTER TABLE "InstitutionProfile"
  ADD COLUMN "trialStartsAt" TIMESTAMP(3),
  ADD COLUMN "trialEndsAt" TIMESTAMP(3),
  ADD COLUMN "trialSelectedModuleIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "trialRequestedAt" TIMESTAMP(3);
ALTER TABLE "InstitutionProfile" ADD CONSTRAINT "InstitutionProfile_trial_dates_valid" CHECK (
  ("trialStartsAt" IS NULL AND "trialEndsAt" IS NULL)
  OR ("trialStartsAt" IS NOT NULL AND "trialEndsAt" IS NOT NULL AND "trialEndsAt" > "trialStartsAt")
);
