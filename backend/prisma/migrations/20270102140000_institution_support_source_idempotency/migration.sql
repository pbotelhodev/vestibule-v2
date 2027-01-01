-- Expand the existing source whitelist without changing any existing ticket.
ALTER TABLE "SupportTicket" DROP CONSTRAINT "SupportTicket_source_check";
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_source_check"
 CHECK ("source" IN ('STAFF','ACCOUNT_ACCESS','STUDENT','REFUND','INSTITUTION_PORTAL'));
ALTER TABLE "SupportTicket" ADD COLUMN "clientRequestId" TEXT,
 ADD COLUMN "clientRequestHash" TEXT,
 ADD CONSTRAINT "SupportTicket_client_request_pair_check" CHECK (
   ("clientRequestId" IS NULL AND "clientRequestHash" IS NULL)
   OR ("source"='INSTITUTION_PORTAL' AND "clientRequestId" IS NOT NULL AND "clientRequestHash" IS NOT NULL)
 );
CREATE UNIQUE INDEX "SupportTicket_client_request_key"
 ON "SupportTicket"("source","subjectId","createdBy","clientRequestId");
