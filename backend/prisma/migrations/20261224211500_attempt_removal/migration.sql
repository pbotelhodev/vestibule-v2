ALTER TABLE "Attempt" ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE TYPE "AttemptRemovalStatus" AS ENUM ('REQUESTED','PENDING_APPROVAL','APPROVED','REJECTED','RESTORED','PURGED');
CREATE TABLE "AttemptRemovalRequest" (
  "id" TEXT NOT NULL,
  "attemptId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "simulationTitle" TEXT NOT NULL,
  "attemptFinishedAt" TIMESTAMP(3) NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "AttemptRemovalStatus" NOT NULL DEFAULT 'REQUESTED',
  "source" TEXT NOT NULL DEFAULT 'STUDENT',
  "forwardedBy" TEXT,
  "forwardingReason" TEXT,
  "reviewedBy" TEXT,
  "reviewReason" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttemptRemovalRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AttemptRemovalRequest_studentId_createdAt_idx" ON "AttemptRemovalRequest"("studentId","createdAt");
CREATE INDEX "AttemptRemovalRequest_attemptId_status_idx" ON "AttemptRemovalRequest"("attemptId","status");
CREATE INDEX "AttemptRemovalRequest_status_createdAt_idx" ON "AttemptRemovalRequest"("status","createdAt");
CREATE UNIQUE INDEX "AttemptRemovalRequest_one_pending" ON "AttemptRemovalRequest"("attemptId") WHERE "status" IN ('REQUESTED','PENDING_APPROVAL');
