ALTER TABLE "Student" ADD COLUMN "planStartedAt" TIMESTAMP(3);
ALTER TABLE "Student" ADD COLUMN "planPaidCents" INTEGER;
ALTER TABLE "Student" ADD CONSTRAINT "Student_planPaidCents_nonnegative" CHECK ("planPaidCents" IS NULL OR "planPaidCents" >= 0);
