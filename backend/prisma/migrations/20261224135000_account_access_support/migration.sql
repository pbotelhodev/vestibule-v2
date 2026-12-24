ALTER TABLE "Student" ADD COLUMN "statusReason" TEXT;
ALTER TABLE "SupportTicket" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'STAFF';
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_source_check" CHECK ("source" IN ('STAFF','ACCOUNT_ACCESS'));
CREATE UNIQUE INDEX "SupportTicket_one_open_access_per_student" ON "SupportTicket"("subjectId") WHERE "source" = 'ACCOUNT_ACCESS' AND "status" IN ('OPEN', 'IN_PROGRESS');
