CREATE TYPE "EnterpriseLeadStatus" AS ENUM ('PENDING_CONTACT', 'CONTACTED', 'CLOSED');
CREATE TABLE "EnterpriseLead" (
    "id" TEXT NOT NULL,
    "institutionName" TEXT NOT NULL,
    "cnpj" TEXT,
    "city" TEXT NOT NULL,
    "studentCount" INTEGER NOT NULL,
    "representativeName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "moduleIds" TEXT[],
    "billingCycle" TEXT NOT NULL,
    "basePerStudentCents" INTEGER NOT NULL,
    "modulePricePerStudentCents" INTEGER NOT NULL,
    "pricePerStudentCents" INTEGER NOT NULL,
    "monthlyTotalCents" INTEGER NOT NULL,
    "annualDiscountPercent" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "status" "EnterpriseLeadStatus" NOT NULL DEFAULT 'PENDING_CONTACT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EnterpriseLead_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EnterpriseLead_status_createdAt_idx" ON "EnterpriseLead"("status", "createdAt");