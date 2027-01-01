ALTER TABLE "InstitutionRenewal" DROP CONSTRAINT IF EXISTS "InstitutionRenewal_sourceType_check";
ALTER TABLE "InstitutionRenewal" ADD CONSTRAINT "InstitutionRenewal_sourceType_check" CHECK ("sourceType" IN ('TRIAL','ANNUAL','INITIAL'));
ALTER TABLE "InstitutionRenewal" ADD COLUMN "paymentSource" TEXT;
ALTER TABLE "InstitutionRenewal" ADD CONSTRAINT "InstitutionRenewal_paymentSource_check" CHECK ("paymentSource" IS NULL OR "paymentSource" IN ('MANUAL','ASAAS_SANDBOX_BOLETO'));
CREATE TABLE "InstitutionBoletoCustomer"(
 "institutionId" TEXT PRIMARY KEY,"externalReference" TEXT NOT NULL UNIQUE,"cnpjFingerprint" TEXT NOT NULL UNIQUE,
 "providerCustomerId" TEXT UNIQUE,"status" TEXT NOT NULL DEFAULT 'CREATING' CHECK ("status" IN ('CREATING','READY','UNCERTAIN','REVIEW')),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "InstitutionBoletoCustomer_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "InstitutionProfile"("institutionId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK ("status" <> 'READY' OR "providerCustomerId" IS NOT NULL)
);
CREATE TABLE "InstitutionBoleto"(
 "renewalId" TEXT PRIMARY KEY,"externalReference" TEXT NOT NULL UNIQUE,"providerCustomerId" TEXT NOT NULL,
 "providerPaymentId" TEXT UNIQUE,"amountCents" BIGINT NOT NULL CHECK ("amountCents">0),"dueDate" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'CREATING' CHECK ("status" IN ('CREATING','UNCERTAIN','PENDING','PAID','REVIEW')),
 "providerStatus" TEXT,"bankSlipUrl" TEXT,"identificationField" TEXT,"createdBy" TEXT NOT NULL,"paidAt" TIMESTAMP(3),
 "emailState" TEXT,"emailClaimedAt" TIMESTAMP(3),"emailSentAt" TIMESTAMP(3),"emailMessageId" TEXT,"emailRecipient" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "InstitutionBoleto_renewalId_fkey" FOREIGN KEY ("renewalId") REFERENCES "InstitutionRenewal"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK ("status" <> 'PAID' OR ("providerPaymentId" IS NOT NULL AND "paidAt" IS NOT NULL)),
 CHECK ("identificationField" IS NULL OR "identificationField" ~ '^[0-9]{47}$')
);