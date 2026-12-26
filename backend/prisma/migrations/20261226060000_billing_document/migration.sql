CREATE TABLE "StudentBillingDocument" (
 "studentId" TEXT NOT NULL,
 "environment" TEXT NOT NULL,
 "ciphertext" TEXT NOT NULL,
 "last4" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "StudentBillingDocument_pkey" PRIMARY KEY ("studentId", "environment"),
 CONSTRAINT "StudentBillingDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE
);