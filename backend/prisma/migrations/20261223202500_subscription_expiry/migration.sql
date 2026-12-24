ALTER TABLE "Student" ADD COLUMN "planExpiresAt" TIMESTAMP(3);
CREATE INDEX "Student_planExpiresAt_idx" ON "Student"("planExpiresAt");
