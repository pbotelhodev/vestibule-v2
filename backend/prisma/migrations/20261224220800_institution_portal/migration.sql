ALTER TABLE "InstitutionProfile" ADD COLUMN "brandColor" TEXT NOT NULL DEFAULT 'teal', ADD COLUMN "logoUrl" TEXT;
ALTER TABLE "InstitutionTeamMember" ADD COLUMN "passwordHash" TEXT, ADD COLUMN "subjects" "Subject"[] NOT NULL DEFAULT ARRAY[]::"Subject"[], ADD COLUMN "avatarUrl" TEXT;
ALTER TABLE "StaffAccess" ADD COLUMN "avatarUrl" TEXT;
ALTER TABLE "Simulation" ADD COLUMN "ownerInstitutionId" TEXT, ADD COLUMN "createdByInstitutionMemberId" TEXT;
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_ownerInstitutionId_fkey" FOREIGN KEY ("ownerInstitutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Simulation_ownerInstitutionId_reviewStatus_idx" ON "Simulation"("ownerInstitutionId","reviewStatus");
ALTER TABLE "Attempt" ADD COLUMN "institutionId" TEXT;
ALTER TABLE "Attempt" ADD CONSTRAINT "Attempt_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Attempt_institutionId_registeredAt_idx" ON "Attempt"("institutionId","registeredAt");
CREATE INDEX "InstitutionTeamMember_institutionId_email_idx" ON "InstitutionTeamMember"("institutionId","email");
CREATE UNIQUE INDEX "InstitutionTeamMember_credential_email_unique" ON "InstitutionTeamMember"("institutionId", LOWER("email")) WHERE "passwordHash" IS NOT NULL AND "email" IS NOT NULL;
CREATE TABLE "InstitutionSession" (
 "id" TEXT NOT NULL,
 "tokenHash" TEXT NOT NULL,
 "memberId" TEXT NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "InstitutionSession_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "InstitutionSession_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "InstitutionTeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InstitutionSession_tokenHash_key" ON "InstitutionSession"("tokenHash");
CREATE INDEX "InstitutionSession_memberId_idx" ON "InstitutionSession"("memberId");
CREATE INDEX "InstitutionSession_expiresAt_idx" ON "InstitutionSession"("expiresAt");