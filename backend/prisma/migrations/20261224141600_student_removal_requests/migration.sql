ALTER TABLE "Student" ADD COLUMN "deletedAt" TIMESTAMP(3), ADD COLUMN "statusBeforeDeletion" "UserStatus";
ALTER TABLE "Student" ADD CONSTRAINT "Student_deleted_metadata_check" CHECK (("deletedAt" IS NULL AND "statusBeforeDeletion" IS NULL) OR ("status"='DELETED' AND "deletedAt" IS NOT NULL AND "statusBeforeDeletion" IN ('ACTIVE','PENDING','SUSPENDED')));
CREATE TYPE "StudentRemovalRequestStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TABLE "StudentRemovalRequest" (
 "id" TEXT NOT NULL, "studentId" TEXT NOT NULL, "requestedBy" TEXT NOT NULL, "reason" TEXT NOT NULL,
 "status" "StudentRemovalRequestStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "reviewedAt" TIMESTAMP(3), "reviewedBy" TEXT, "reviewReason" TEXT,
 CONSTRAINT "StudentRemovalRequest_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudentRemovalRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "StudentRemovalRequest_review_check" CHECK (("status"='PENDING' AND "reviewedAt" IS NULL AND "reviewedBy" IS NULL) OR ("status"<>'PENDING' AND "reviewedAt" IS NOT NULL AND "reviewedBy" IS NOT NULL))
);
CREATE UNIQUE INDEX "StudentRemovalRequest_one_pending_per_student" ON "StudentRemovalRequest"("studentId") WHERE "status"='PENDING';
CREATE INDEX "StudentRemovalRequest_status_createdAt_idx" ON "StudentRemovalRequest"("status","createdAt");
CREATE INDEX "StudentRemovalRequest_studentId_status_idx" ON "StudentRemovalRequest"("studentId","status");
CREATE INDEX "StudentRemovalRequest_requestedBy_createdAt_idx" ON "StudentRemovalRequest"("requestedBy","createdAt");
