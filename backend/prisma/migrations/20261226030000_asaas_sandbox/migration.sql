CREATE TABLE "AsaasOrder" (
 "id" TEXT PRIMARY KEY,
 "accountId" TEXT NOT NULL,
 "requestKey" TEXT NOT NULL,
 "requestHash" TEXT NOT NULL,
 "plan" "Plan" NOT NULL,
 "billing" TEXT NOT NULL,
 "paymentMethod" TEXT NOT NULL,
 "amountCents" INTEGER NOT NULL,
 "listCents" INTEGER NOT NULL,
 "creditCents" INTEGER NOT NULL DEFAULT 0,
 "sellerId" TEXT,
 "promoCode" TEXT,
 "recurring" BOOLEAN NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'CREATING',
 "recurrenceStatus" TEXT,
 "customerId" TEXT,
 "providerPaymentId" TEXT,
 "providerCheckoutId" TEXT,
 "providerSubscriptionId" TEXT,
 "providerAuthorizationId" TEXT,
 "hostedUrl" TEXT,
 "qrPayload" TEXT,
 "qrImage" TEXT,
 "qrExpiresAt" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "AsaasOrder_accountId_requestKey_key" ON "AsaasOrder"("accountId","requestKey");
CREATE UNIQUE INDEX "AsaasOrder_customerId_key" ON "AsaasOrder"("customerId");
CREATE UNIQUE INDEX "AsaasOrder_providerPaymentId_key" ON "AsaasOrder"("providerPaymentId");
CREATE UNIQUE INDEX "AsaasOrder_providerCheckoutId_key" ON "AsaasOrder"("providerCheckoutId");
CREATE UNIQUE INDEX "AsaasOrder_providerSubscriptionId_key" ON "AsaasOrder"("providerSubscriptionId");
CREATE UNIQUE INDEX "AsaasOrder_providerAuthorizationId_key" ON "AsaasOrder"("providerAuthorizationId");
CREATE INDEX "AsaasOrder_accountId_createdAt_idx" ON "AsaasOrder"("accountId","createdAt");
CREATE TABLE "AsaasPayment" (
 "id" TEXT PRIMARY KEY,
 "orderId" TEXT NOT NULL REFERENCES "AsaasOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "amountCents" INTEGER NOT NULL,
 "status" TEXT NOT NULL,
 "paidAt" TIMESTAMP(3),
 "termStart" TIMESTAMP(3),
 "termEnd" TIMESTAMP(3),
 "previousTerm" JSONB,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "AsaasPayment_orderId_createdAt_idx" ON "AsaasPayment"("orderId","createdAt");
CREATE TABLE "AsaasWebhookEvent" (
 "id" TEXT PRIMARY KEY,
 "event" TEXT NOT NULL,
 "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);