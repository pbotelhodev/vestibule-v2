ALTER TABLE "SupportTicket" ADD COLUMN "assigneeId" TEXT, ADD COLUMN "assignedAt" TIMESTAMP(3), ADD COLUMN "reopenedAt" TIMESTAMP(3), ADD COLUMN "reopenedReason" TEXT;
-- Existing progress predates ownership. Preserve every ticket and return unassigned work to the queue.
UPDATE "SupportTicket" SET "status" = 'OPEN' WHERE "status" = 'IN_PROGRESS';
UPDATE "SupportTicket" AS t SET "assigneeId" = t."updatedBy", "assignedAt" = t."updatedAt" FROM "StaffAccess" AS s WHERE t."status" = 'RESOLVED' AND s."studentId" = t."updatedBy";
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "StaffAccess"("studentId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_assignment_check" CHECK (("status" = 'OPEN' AND "assigneeId" IS NULL AND "assignedAt" IS NULL) OR ("status" = 'IN_PROGRESS' AND "assigneeId" IS NOT NULL AND "assignedAt" IS NOT NULL) OR ("status" = 'RESOLVED' AND (("assigneeId" IS NULL AND "assignedAt" IS NULL) OR ("assigneeId" IS NOT NULL AND "assignedAt" IS NOT NULL))));
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_reopened_check" CHECK (("reopenedAt" IS NULL AND "reopenedReason" IS NULL) OR ("reopenedAt" IS NOT NULL AND "reopenedReason" IN ('STAFF_REMOVED','STAFF_UNAVAILABLE')));
CREATE INDEX "SupportTicket_assigneeId_status_idx" ON "SupportTicket"("assigneeId","status");
