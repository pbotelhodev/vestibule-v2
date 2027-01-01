-- Additive soft-removal metadata; all submitted text and existing correction remain intact.
ALTER TABLE "EssaySubmission"
 ADD COLUMN "archivedAt" TIMESTAMP(3),
 ADD COLUMN "archivedBy" TEXT,
 ADD COLUMN "archiveReason" TEXT;
CREATE INDEX "EssaySubmission_archivedAt_status_submittedAt_idx"
 ON "EssaySubmission"("archivedAt", "status", "submittedAt");
