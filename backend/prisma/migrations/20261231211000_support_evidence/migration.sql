-- Additive private attachment references, existing tickets/messages unchanged.
ALTER TABLE "SupportTicket" ADD COLUMN "attachments" JSONB;
ALTER TABLE "SupportMessage" ADD COLUMN "attachments" JSONB;
