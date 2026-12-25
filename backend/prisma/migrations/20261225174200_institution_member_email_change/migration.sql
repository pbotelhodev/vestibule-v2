CREATE TABLE "InstitutionMemberEmailChange" (
  "id" TEXT NOT NULL, "memberId" TEXT NOT NULL, "institutionId" TEXT NOT NULL,
  "currentEmail" TEXT NOT NULL, "newEmail" TEXT NOT NULL, "passwordFingerprint" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionMemberEmailChange_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "InstitutionMemberEmailChange_memberId_key" ON "InstitutionMemberEmailChange"("memberId");
CREATE UNIQUE INDEX "InstitutionMemberEmailChange_tokenHash_key" ON "InstitutionMemberEmailChange"("tokenHash");
ALTER TABLE "InstitutionMemberEmailChange" ADD CONSTRAINT "InstitutionMemberEmailChange_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "InstitutionTeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
