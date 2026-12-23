-- Existing attempts do not have a reliable historical plan; leave it NULL.
ALTER TABLE "Attempt" ADD COLUMN "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "planAtAttempt" "Plan";

CREATE INDEX "Attempt_studentId_planAtAttempt_registeredAt_idx"
ON "Attempt"("studentId", "planAtAttempt", "registeredAt");
