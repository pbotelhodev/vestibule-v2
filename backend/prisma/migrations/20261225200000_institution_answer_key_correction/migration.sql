CREATE TABLE "InstitutionAnswerKeyCorrection" (
 "id" TEXT NOT NULL PRIMARY KEY, "institutionId" TEXT NOT NULL, "simulationId" TEXT NOT NULL,
 "simulationTitle" TEXT NOT NULL, "requestKey" TEXT NOT NULL, "requestedBy" TEXT NOT NULL,
 "requesterName" TEXT NOT NULL, "reason" TEXT NOT NULL, "changes" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING', "reviewedBy" TEXT, "reviewerName" TEXT,
 "reviewReason" TEXT, "reviewedAt" TIMESTAMP(3), "affectedAttempts" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "InstitutionAnswerKeyCorrection_status_check" CHECK ("status" IN ('PENDING','APPROVED','REJECTED'))
);
CREATE UNIQUE INDEX "InstitutionAnswerKeyCorrection_institutionId_requestKey_key" ON "InstitutionAnswerKeyCorrection"("institutionId","requestKey");
CREATE INDEX "InstitutionAnswerKeyCorrection_institutionId_status_createdAt_idx" ON "InstitutionAnswerKeyCorrection"("institutionId","status","createdAt");
CREATE INDEX "InstitutionAnswerKeyCorrection_simulationId_status_idx" ON "InstitutionAnswerKeyCorrection"("simulationId","status");
CREATE UNIQUE INDEX "InstitutionAnswerKeyCorrection_pending_simulation_key" ON "InstitutionAnswerKeyCorrection"("simulationId") WHERE "status"='PENDING';
CREATE TABLE "InstitutionAnswerKeyCorrectionResult" (
 "id" TEXT NOT NULL PRIMARY KEY, "correctionId" TEXT NOT NULL, "attemptId" TEXT NOT NULL,
 "previousCorrect" INTEGER NOT NULL, "newCorrect" INTEGER NOT NULL, "totalQuestions" INTEGER NOT NULL,
 CONSTRAINT "InstitutionAnswerKeyCorrectionResult_correctionId_fkey" FOREIGN KEY ("correctionId") REFERENCES "InstitutionAnswerKeyCorrection"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "InstitutionAnswerKeyCorrectionResult_correctionId_attemptId_key" ON "InstitutionAnswerKeyCorrectionResult"("correctionId","attemptId");
