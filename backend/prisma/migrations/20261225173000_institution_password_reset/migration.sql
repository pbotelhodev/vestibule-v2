CREATE TABLE "InstitutionPasswordReset" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "initiatedBy" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordFingerprint" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InstitutionPasswordReset_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "InstitutionPasswordReset_studentId_key" ON "InstitutionPasswordReset"("studentId");
CREATE UNIQUE INDEX "InstitutionPasswordReset_tokenHash_key" ON "InstitutionPasswordReset"("tokenHash");
CREATE INDEX "InstitutionPasswordReset_institutionId_expiresAt_idx" ON "InstitutionPasswordReset"("institutionId","expiresAt");
ALTER TABLE "InstitutionPasswordReset" ADD CONSTRAINT "InstitutionPasswordReset_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
