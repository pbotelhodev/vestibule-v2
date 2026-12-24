CREATE TYPE "RefundRequestStatus" AS ENUM ('REQUESTED','PENDING_APPROVAL','APPROVED','REJECTED');
CREATE TABLE "RefundRequest" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "ticketId" TEXT NOT NULL REFERENCES "SupportTicket"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "invoiceId" TEXT NOT NULL REFERENCES "BillingInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "RefundRequestStatus" NOT NULL DEFAULT 'REQUESTED',
  "submittedAt" TIMESTAMP(3), "submittedBy" TEXT, "reviewedAt" TIMESTAMP(3), "reviewedBy" TEXT, "decisionReason" TEXT,
  "commercialNote" TEXT, "customerRequest" TEXT, "evidence" JSONB, "noEvidenceReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "RefundRequest_ticketId_key" ON "RefundRequest"("ticketId");
CREATE UNIQUE INDEX "RefundRequest_invoiceId_key" ON "RefundRequest"("invoiceId");
CREATE INDEX "RefundRequest_status_createdAt_idx" ON "RefundRequest"("status","createdAt");
