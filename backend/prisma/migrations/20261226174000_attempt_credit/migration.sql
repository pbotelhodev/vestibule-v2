ALTER TABLE "Attempt" ADD COLUMN "purchasedCredit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AsaasPayment" ADD COLUMN "consumedAttemptId" TEXT;
CREATE UNIQUE INDEX "AsaasPayment_consumedAttemptId_key" ON "AsaasPayment"("consumedAttemptId");
