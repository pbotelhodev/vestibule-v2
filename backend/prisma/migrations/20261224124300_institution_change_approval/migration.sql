CREATE TYPE "InstitutionChangeAction" AS ENUM ('CREATE_INSTITUTION','UPDATE_INSTITUTION','UPDATE_PROFILE','CREATE_TEAM','UPDATE_TEAM','ASSIGN_SIMULATION','UNASSIGN_SIMULATION','UPDATE_LEAD');
CREATE TYPE "InstitutionChangeStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TABLE "InstitutionChangeRequest" (
  "id" TEXT NOT NULL,
  "action" "InstitutionChangeAction" NOT NULL,
  "institutionId" TEXT,
  "resourceId" TEXT,
  "requestedBy" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "before" JSONB,
  "status" "InstitutionChangeStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedAt" TIMESTAMP(3),
  "reviewedBy" TEXT,
  "reason" TEXT,
  "result" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionChangeRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InstitutionChangeRequest_review_check" CHECK (
    ("status"='PENDING' AND "reviewedAt" IS NULL AND "reviewedBy" IS NULL)
    OR ("status" IN ('APPROVED','REJECTED') AND "reviewedAt" IS NOT NULL AND "reviewedBy" IS NOT NULL)
  ),
  CONSTRAINT "InstitutionChangeRequest_resource_check" CHECK (
    ("action"='CREATE_INSTITUTION' AND "resourceId" IS NULL)
    OR ("action"='UPDATE_LEAD' AND "institutionId" IS NULL AND "resourceId" IS NOT NULL)
    OR ("action" IN ('UPDATE_INSTITUTION','UPDATE_PROFILE','CREATE_TEAM','ASSIGN_SIMULATION') AND "institutionId" IS NOT NULL)
    OR ("action" IN ('UPDATE_TEAM','UNASSIGN_SIMULATION') AND "institutionId" IS NOT NULL AND "resourceId" IS NOT NULL)
  )
);
CREATE INDEX "InstitutionChangeRequest_status_createdAt_idx" ON "InstitutionChangeRequest"("status","createdAt");
CREATE INDEX "InstitutionChangeRequest_requestedBy_createdAt_idx" ON "InstitutionChangeRequest"("requestedBy","createdAt");
CREATE INDEX "InstitutionChangeRequest_institutionId_idx" ON "InstitutionChangeRequest"("institutionId");
