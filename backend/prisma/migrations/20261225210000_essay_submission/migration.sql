CREATE TABLE "EssaySubmission" (
"id" TEXT NOT NULL PRIMARY KEY, "studentId" TEXT NOT NULL, "institutionId" TEXT, "clientKey" TEXT NOT NULL,
"themeId" TEXT NOT NULL, "themeTitle" TEXT NOT NULL, "body" TEXT NOT NULL,
"status" TEXT NOT NULL DEFAULT 'DRAFT', "score" INTEGER, "feedback" JSONB,
"reviewSource" TEXT, "reviewedBy" TEXT, "submittedAt" TIMESTAMP(3), "reviewedAt" TIMESTAMP(3),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "EssaySubmission_status_check" CHECK ("status" IN ('DRAFT','PENDING','REVIEWING','REVIEWED')),
CONSTRAINT "EssaySubmission_score_check" CHECK ("score" IS NULL OR "score" BETWEEN 0 AND 1000)
);
CREATE UNIQUE INDEX "EssaySubmission_studentId_clientKey_key" ON "EssaySubmission"("studentId","clientKey");
CREATE INDEX "EssaySubmission_studentId_institutionId_updatedAt_idx" ON "EssaySubmission"("studentId","institutionId","updatedAt");
CREATE INDEX "EssaySubmission_institutionId_status_submittedAt_idx" ON "EssaySubmission"("institutionId","status","submittedAt");