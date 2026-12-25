CREATE TABLE "PublicContact" (
  "id" TEXT NOT NULL, "lookupHash" TEXT NOT NULL, "name" TEXT NOT NULL,
  "email" TEXT NOT NULL, "category" TEXT NOT NULL, "message" TEXT NOT NULL,
  "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN', "assigneeId" TEXT,
  "assigneeName" TEXT, "response" TEXT, "respondedAt" TIMESTAMP(3),
  "resolvedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PublicContact_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PublicContact_status_createdAt_idx" ON "PublicContact"("status","createdAt");
CREATE INDEX "PublicContact_assigneeId_status_idx" ON "PublicContact"("assigneeId","status");
CREATE INDEX "PublicContact_email_createdAt_idx" ON "PublicContact"("email","createdAt");