ALTER TABLE "SupportTicket" ADD COLUMN "assigneeNameSnapshot" TEXT;
UPDATE "SupportTicket" AS t SET "assigneeNameSnapshot"=s."name" FROM "Student" AS s WHERE t."assigneeId"=s."id";
