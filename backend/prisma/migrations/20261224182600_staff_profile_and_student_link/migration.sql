ALTER TABLE "StaffAccess" ADD COLUMN "displayName" TEXT, ADD COLUMN "contactEmail" TEXT, ADD COLUMN "contactPhone" TEXT, ADD COLUMN "linkedStudentId" TEXT;
CREATE UNIQUE INDEX "StaffAccess_linkedStudentId_key" ON "StaffAccess"("linkedStudentId");
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_linkedStudentId_fkey" FOREIGN KEY ("linkedStudentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_separate_link_check" CHECK ("linkedStudentId" IS NULL OR "linkedStudentId" <> "studentId");
