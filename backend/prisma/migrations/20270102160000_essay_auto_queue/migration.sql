ALTER TABLE "EssaySubmission" ADD COLUMN "aiConsentAt" TIMESTAMP(3), ADD COLUMN "aiConsentProvider" TEXT, ADD COLUMN "aiNextAttemptAt" TIMESTAMP(3), ADD COLUMN "aiAttemptCount" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "EssaySubmission_aiNextAttemptAt_status_idx" ON "EssaySubmission"("aiNextAttemptAt","status");
