CREATE TYPE "StaffRole" AS ENUM ('ADMIN', 'SALES', 'CONTENT');

CREATE TABLE "StaffAccess" (
  "studentId" TEXT NOT NULL,
  "role" "StaffRole" NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "promoCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StaffAccess_pkey" PRIMARY KEY ("studentId"),
  CONSTRAINT "StaffAccess_sales_code" CHECK (("role" = 'SALES' AND "promoCode" IS NOT NULL AND "promoCode" ~ '^[A-Z0-9_-]{1,64}$') OR ("role" <> 'SALES' AND "promoCode" IS NULL))
);
CREATE UNIQUE INDEX "StaffAccess_promoCode_key" ON "StaffAccess"("promoCode");
CREATE INDEX "StaffAccess_role_active_idx" ON "StaffAccess"("role","active");
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StaffAudit" (
  "id" TEXT NOT NULL,
  "actorStudentId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "details" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StaffAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StaffAudit_actorStudentId_createdAt_idx" ON "StaffAudit"("actorStudentId","createdAt");
CREATE INDEX "StaffAudit_targetType_targetId_createdAt_idx" ON "StaffAudit"("targetType","targetId","createdAt");
