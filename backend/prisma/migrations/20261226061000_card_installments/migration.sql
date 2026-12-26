ALTER TABLE "AsaasOrder" ADD COLUMN "installmentCount" INTEGER NOT NULL DEFAULT 1, ADD COLUMN "providerInstallmentId" TEXT;
CREATE UNIQUE INDEX "AsaasOrder_providerInstallmentId_key" ON "AsaasOrder"("providerInstallmentId");
ALTER TABLE "AsaasOrder" ADD CONSTRAINT "AsaasOrder_installment_count_check" CHECK ("installmentCount" BETWEEN 1 AND 10 AND ("installmentCount"=1 OR ("billing"='annual' AND "paymentMethod"='card')));
