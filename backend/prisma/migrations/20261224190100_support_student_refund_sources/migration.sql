ALTER TABLE "SupportTicket" DROP CONSTRAINT "SupportTicket_source_check";
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_source_check" CHECK ("source" IN ('STAFF','ACCOUNT_ACCESS','STUDENT','REFUND'));
