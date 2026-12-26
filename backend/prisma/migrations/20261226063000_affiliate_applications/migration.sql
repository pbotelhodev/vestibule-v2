CREATE TABLE "AffiliateApplication" (
 "id" TEXT PRIMARY KEY,
 "name" TEXT NOT NULL,
 "email" TEXT NOT NULL,
 "username" TEXT NOT NULL,
 "passwordHash" TEXT,
 "receiptHash" TEXT NOT NULL,
 "channels" TEXT NOT NULL,
 "description" TEXT,
 "termsVersion" TEXT NOT NULL,
 "termsAcceptedAt" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "decidedAt" TIMESTAMP(3),
 "decidedBy" TEXT,
 "decisionReason" TEXT,
 "approvedStaffId" TEXT,
 "commissionBps" INTEGER,
 CONSTRAINT "AffiliateApplication_status_check" CHECK ("status" IN ('PENDING','APPROVED','REJECTED')),
 CONSTRAINT "AffiliateApplication_decision_check" CHECK (("status" = 'PENDING' AND "passwordHash" IS NOT NULL AND "decidedAt" IS NULL AND "decidedBy" IS NULL AND "approvedStaffId" IS NULL AND "commissionBps" IS NULL) OR ("status" = 'APPROVED' AND "passwordHash" IS NULL AND "decidedAt" IS NOT NULL AND "decidedBy" IS NOT NULL AND "approvedStaffId" IS NOT NULL AND "commissionBps" IS NOT NULL AND "commissionBps" BETWEEN 0 AND 10000) OR ("status" = 'REJECTED' AND "passwordHash" IS NULL AND "decidedAt" IS NOT NULL AND "decidedBy" IS NOT NULL AND "decisionReason" IS NOT NULL AND "approvedStaffId" IS NULL AND "commissionBps" IS NULL))
);
CREATE UNIQUE INDEX "AffiliateApplication_email_key" ON "AffiliateApplication"("email");
CREATE UNIQUE INDEX "AffiliateApplication_username_key" ON "AffiliateApplication"("username");
CREATE UNIQUE INDEX "AffiliateApplication_receiptHash_key" ON "AffiliateApplication"("receiptHash");
CREATE INDEX "AffiliateApplication_status_createdAt_idx" ON "AffiliateApplication"("status","createdAt");
