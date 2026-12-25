CREATE TABLE "StudentEmailToken" (
 "id" TEXT NOT NULL,
 "studentId" TEXT NOT NULL,
 "purpose" TEXT NOT NULL,
 "accountScope" TEXT NOT NULL,
 "email" TEXT NOT NULL,
 "fingerprint" TEXT NOT NULL,
 "tokenHash" TEXT NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "consumedAt" TIMESTAMP(3),
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StudentEmailToken_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "StudentEmailToken_purpose_check" CHECK ("purpose" IN ('RESET','VERIFY')),
 CONSTRAINT "StudentEmailToken_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StudentEmailToken_studentId_purpose_key" ON "StudentEmailToken"("studentId","purpose");
CREATE UNIQUE INDEX "StudentEmailToken_tokenHash_key" ON "StudentEmailToken"("tokenHash");
CREATE INDEX "StudentEmailToken_expiresAt_idx" ON "StudentEmailToken"("expiresAt");
