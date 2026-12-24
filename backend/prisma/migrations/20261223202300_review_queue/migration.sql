-- Preserve original flag and attempt history; only track review completion.
ALTER TABLE "AttemptAnswer" ADD COLUMN "reviewedAt" TIMESTAMP(3);
