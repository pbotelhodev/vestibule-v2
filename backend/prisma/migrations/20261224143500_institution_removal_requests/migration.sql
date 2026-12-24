CREATE TYPE "InstitutionRemovalRequestStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TABLE "InstitutionRemovalRequest" (
 "id" TEXT NOT NULL, "institutionId" TEXT NOT NULL, "requestedBy" TEXT NOT NULL, "reason" TEXT NOT NULL,
 "status" "InstitutionRemovalRequestStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "reviewedAt" TIMESTAMP(3), "reviewedBy" TEXT, "reviewReason" TEXT,
 CONSTRAINT "InstitutionRemovalRequest_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "InstitutionRemovalRequest_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "InstitutionRemovalRequest_review_check" CHECK (("status"='PENDING' AND "reviewedAt" IS NULL AND "reviewedBy" IS NULL) OR ("status"<>'PENDING' AND "reviewedAt" IS NOT NULL AND "reviewedBy" IS NOT NULL))
);
CREATE UNIQUE INDEX "InstitutionRemovalRequest_one_pending_per_institution" ON "InstitutionRemovalRequest"("institutionId") WHERE "status"='PENDING';
CREATE INDEX "InstitutionRemovalRequest_status_createdAt_idx" ON "InstitutionRemovalRequest"("status","createdAt");
CREATE INDEX "InstitutionRemovalRequest_institutionId_status_idx" ON "InstitutionRemovalRequest"("institutionId","status");
CREATE INDEX "InstitutionRemovalRequest_requestedBy_createdAt_idx" ON "InstitutionRemovalRequest"("requestedBy","createdAt");
