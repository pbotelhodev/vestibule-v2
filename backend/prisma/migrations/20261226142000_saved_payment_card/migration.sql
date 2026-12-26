DROP INDEX "AsaasOrder_customerId_key";
CREATE INDEX "AsaasOrder_customerId_idx" ON "AsaasOrder"("customerId");
CREATE TABLE "SavedPaymentCard" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "environment" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "ciphertext" TEXT NOT NULL,
  "last4" TEXT NOT NULL,
  "brand" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SavedPaymentCard_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SavedPaymentCard_studentId_environment_createdAt_idx" ON "SavedPaymentCard"("studentId","environment","createdAt");
ALTER TABLE "SavedPaymentCard" ADD CONSTRAINT "SavedPaymentCard_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SavedPaymentCard" ADD CONSTRAINT "SavedPaymentCard_id_fkey" FOREIGN KEY ("id") REFERENCES "AsaasOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;