CREATE TYPE "SimulationReviewStatus" AS ENUM ('DRAFT','PENDING','APPROVED','REJECTED');
ALTER TABLE "Simulation"
  ADD COLUMN "reviewStatus" "SimulationReviewStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "submittedAt" TIMESTAMP(3),
  ADD COLUMN "submittedBy" TEXT,
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedBy" TEXT,
  ADD COLUMN "rejectionReason" TEXT;
-- Existing public exams are already approved; do not invent approving actors or dates.
UPDATE "Simulation" SET "reviewStatus"='APPROVED' WHERE "published"=true;
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_publication_review_check" CHECK (NOT "published" OR "reviewStatus"='APPROVED');
CREATE INDEX "Simulation_reviewStatus_createdAt_idx" ON "Simulation"("reviewStatus","createdAt");
