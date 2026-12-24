CREATE TABLE "EmailChangeRequest" (
 "id" TEXT NOT NULL,
 "studentId" TEXT NOT NULL,
 "currentEmail" TEXT NOT NULL,
 "newEmail" TEXT,
 "tokenHash" TEXT NOT NULL,
 "stage" TEXT NOT NULL DEFAULT 'CURRENT',
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "initiatedBy" TEXT NOT NULL,
 "completedAt" TIMESTAMP(3),
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "EmailChangeRequest_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "EmailChangeRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "EmailChangeRequest_studentId_key" ON "EmailChangeRequest"("studentId");
CREATE UNIQUE INDEX "EmailChangeRequest_tokenHash_key" ON "EmailChangeRequest"("tokenHash");
