CREATE TABLE "InstitutionGoogleIdentity" (
  "memberId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "googleId" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  CONSTRAINT "InstitutionGoogleIdentity_pkey" PRIMARY KEY ("memberId")
);
CREATE UNIQUE INDEX "InstitutionGoogleIdentity_institutionId_googleId_key" ON "InstitutionGoogleIdentity"("institutionId", "googleId");
ALTER TABLE "InstitutionGoogleIdentity" ADD CONSTRAINT "InstitutionGoogleIdentity_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "InstitutionTeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "InstitutionGoogleLoginGrant" (
  "tokenHash" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "googleId" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionGoogleLoginGrant_pkey" PRIMARY KEY ("tokenHash")
);
CREATE INDEX "InstitutionGoogleLoginGrant_memberId_idx" ON "InstitutionGoogleLoginGrant"("memberId");
CREATE INDEX "InstitutionGoogleLoginGrant_expiresAt_idx" ON "InstitutionGoogleLoginGrant"("expiresAt");
ALTER TABLE "InstitutionGoogleLoginGrant" ADD CONSTRAINT "InstitutionGoogleLoginGrant_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "InstitutionTeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
