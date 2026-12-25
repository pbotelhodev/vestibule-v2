CREATE TABLE "InstitutionClass" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "institutionId" TEXT NOT NULL REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "name" TEXT NOT NULL,
 "archivedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "InstitutionClass_institutionId_name_key" ON "InstitutionClass"("institutionId","name");
CREATE INDEX "InstitutionClass_institutionId_archivedAt_idx" ON "InstitutionClass"("institutionId","archivedAt");
CREATE TABLE "InstitutionClassEnrollment" (
 "classId" TEXT NOT NULL REFERENCES "InstitutionClass"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "studentId" TEXT NOT NULL REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("classId","studentId")
);
CREATE INDEX "InstitutionClassEnrollment_studentId_idx" ON "InstitutionClassEnrollment"("studentId");
ALTER TABLE "Simulation" ADD COLUMN "opensAt" TIMESTAMP(3), ADD COLUMN "closesAt" TIMESTAMP(3), ADD COLUMN "audienceClassId" TEXT;
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_audienceClassId_fkey" FOREIGN KEY ("audienceClassId") REFERENCES "InstitutionClass"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_valid_schedule" CHECK (("opensAt" IS NULL AND "closesAt" IS NULL) OR ("ownerInstitutionId" IS NOT NULL AND "opensAt" IS NOT NULL AND "closesAt" IS NOT NULL AND "closesAt" > "opensAt"));
CREATE TABLE "InstitutionExamRun" (
 "simulationId" TEXT NOT NULL REFERENCES "Simulation"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "studentId" TEXT NOT NULL,
 "institutionId" TEXT NOT NULL,
 "startedAt" TIMESTAMP(3) NOT NULL,
 "deadlineAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY("simulationId","studentId"),
 CONSTRAINT "InstitutionExamRun_valid_deadline" CHECK ("deadlineAt" > "startedAt")
);
CREATE INDEX "InstitutionExamRun_institutionId_studentId_idx" ON "InstitutionExamRun"("institutionId","studentId");
