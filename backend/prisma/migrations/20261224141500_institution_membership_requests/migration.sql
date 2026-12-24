CREATE UNIQUE INDEX "Student_institution_code_unique_ci" ON "Student"(LOWER("institutionCode")) WHERE "role" = 'INSTITUTION' AND "institutionCode" IS NOT NULL;
CREATE TYPE "InstitutionMembershipStatus" AS ENUM ('PENDING','APPROVED','REJECTED','CANCELED');
CREATE TABLE "InstitutionMembershipRequest" (
 "id" TEXT NOT NULL, "studentId" TEXT NOT NULL, "institutionId" TEXT NOT NULL,
 "status" "InstitutionMembershipStatus" NOT NULL DEFAULT 'PENDING',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviewedAt" TIMESTAMP(3), "reviewedBy" TEXT, "reason" TEXT,
 CONSTRAINT "InstitutionMembershipRequest_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "InstitutionMembershipRequest_student_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "InstitutionMembershipRequest_institution_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "InstitutionMembershipRequest_review_check" CHECK (("status"='PENDING' AND "reviewedAt" IS NULL AND "reviewedBy" IS NULL) OR ("status"<>'PENDING' AND "reviewedAt" IS NOT NULL AND "reviewedBy" IS NOT NULL)),
 CONSTRAINT "InstitutionMembershipRequest_distinct_check" CHECK ("studentId" <> "institutionId")
);
CREATE UNIQUE INDEX "InstitutionMembershipRequest_one_pending_per_student" ON "InstitutionMembershipRequest"("studentId") WHERE "status"='PENDING';
CREATE INDEX "InstitutionMembershipRequest_institutionId_status_createdAt_idx" ON "InstitutionMembershipRequest"("institutionId","status","createdAt");
CREATE INDEX "InstitutionMembershipRequest_studentId_createdAt_idx" ON "InstitutionMembershipRequest"("studentId","createdAt");
