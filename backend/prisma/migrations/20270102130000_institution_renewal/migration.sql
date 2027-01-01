CREATE TABLE "InstitutionRenewal" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL CHECK ("sourceType" IN ('TRIAL','ANNUAL')),
  "sourceEndsAt" TIMESTAMP(3) NOT NULL,
  "sourceFingerprint" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT' CHECK ("status" IN ('DRAFT','SUBMITTED','PROPOSED','AWAITING_PAYMENT','PAID_SCHEDULED','ACTIVE')),
  "proposal" JSONB,
  "submittedAt" TIMESTAMP(3),"proposedAt" TIMESTAMP(3),"acceptedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),"paidAmountCents" BIGINT,"paymentReference" TEXT,
  "startsAt" TIMESTAMP(3),"endsAt" TIMESTAMP(3),"activatedAt" TIMESTAMP(3),
  "createdBy" TEXT NOT NULL,"approvedBy" TEXT,"paidBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionRenewal_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InstitutionRenewal_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "InstitutionProfile"("institutionId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "renewal_paid_data" CHECK ("status" NOT IN ('PAID_SCHEDULED','ACTIVE') OR
    ("paidAt" IS NOT NULL AND "paidBy" IS NOT NULL AND "paidAmountCents" IS NOT NULL AND "paidAmountCents" >= 0 AND "paymentReference" IS NOT NULL AND "startsAt" IS NOT NULL AND "endsAt" IS NOT NULL AND "endsAt" > "startsAt")),
  CONSTRAINT "renewal_active_data" CHECK ("status" <> 'ACTIVE' OR "activatedAt" IS NOT NULL)
);
CREATE UNIQUE INDEX "InstitutionRenewal_institutionId_sourceType_sourceEndsAt_key" ON "InstitutionRenewal"("institutionId","sourceType","sourceEndsAt");
CREATE UNIQUE INDEX "InstitutionRenewal_paymentReference_key" ON "InstitutionRenewal"("paymentReference");
CREATE INDEX "InstitutionRenewal_status_startsAt_idx" ON "InstitutionRenewal"("status","startsAt");
CREATE INDEX "InstitutionRenewal_institutionId_status_idx" ON "InstitutionRenewal"("institutionId","status");
CREATE TABLE "InstitutionRenewalDocument" (
  "id" TEXT NOT NULL,"renewalId" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('CONTRACT','PAYMENT_INSTRUCTIONS','PAYMENT_PROOF','RECEIPT')),
  "bytes" BYTEA NOT NULL,"size" INTEGER NOT NULL CHECK ("size" > 0 AND "size" <= 3145728),
  "sha256" TEXT NOT NULL,"uploadedBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstitutionRenewalDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InstitutionRenewalDocument_renewalId_fkey" FOREIGN KEY ("renewalId") REFERENCES "InstitutionRenewal"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "renewal_document_size" CHECK (octet_length("bytes")="size")
);
CREATE UNIQUE INDEX "InstitutionRenewalDocument_renewalId_kind_key" ON "InstitutionRenewalDocument"("renewalId","kind");