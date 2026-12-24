ALTER TYPE "InstitutionChangeAction" ADD VALUE 'CONVERT_LEAD';
ALTER TYPE "InstitutionChangeAction" ADD VALUE 'ARCHIVE_LEAD';
ALTER TABLE "EnterpriseLead" ADD COLUMN "archivedAt" TIMESTAMP(3), ADD COLUMN "convertedInstitutionId" TEXT;
CREATE UNIQUE INDEX "EnterpriseLead_convertedInstitutionId_key" ON "EnterpriseLead"("convertedInstitutionId");
ALTER TABLE "EnterpriseLead" ADD CONSTRAINT "EnterpriseLead_convertedInstitutionId_fkey" FOREIGN KEY ("convertedInstitutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EnterpriseLead" ADD CONSTRAINT "EnterpriseLead_terminal_state_check" CHECK (("archivedAt" IS NULL OR "convertedInstitutionId" IS NULL) AND (("archivedAt" IS NULL AND "convertedInstitutionId" IS NULL) OR "status" = 'CLOSED'));
