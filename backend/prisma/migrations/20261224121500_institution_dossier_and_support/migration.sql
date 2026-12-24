CREATE TYPE "InstitutionPlanStatus" AS ENUM ('NOT_CONFIGURED','PROPOSED','ACTIVE','SUSPENDED','ENDED');
CREATE TYPE "InstitutionTeamRole" AS ENUM ('TEACHER','MANAGER','ADMIN');
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN','IN_PROGRESS','RESOLVED');
CREATE TYPE "SupportPriority" AS ENUM ('LOW','NORMAL','HIGH');

CREATE TABLE "InstitutionProfile" (
  "institutionId" TEXT NOT NULL,
  "cnpj" TEXT,
  "city" TEXT,
  "phone" TEXT,
  "responsibleName" TEXT,
  "seatLimit" INTEGER,
  "moduleIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "billingCycle" TEXT,
  "pricePerStudentCents" INTEGER,
  "planStatus" "InstitutionPlanStatus" NOT NULL DEFAULT 'NOT_CONFIGURED',
  "planStartsAt" TIMESTAMP(3),
  "planEndsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionProfile_pkey" PRIMARY KEY ("institutionId"),
  CONSTRAINT "InstitutionProfile_plan_values_check" CHECK (("seatLimit" IS NULL OR "seatLimit" BETWEEN 1 AND 100000) AND ("pricePerStudentCents" IS NULL OR "pricePerStudentCents" >= 0) AND ("billingCycle" IS NULL OR "billingCycle" IN ('monthly','annual')) AND ("planStartsAt" IS NULL OR "planEndsAt" IS NULL OR "planEndsAt" >= "planStartsAt"))
);
ALTER TABLE "InstitutionProfile" ADD CONSTRAINT "InstitutionProfile_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "InstitutionTeamMember" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT,
  "phone" TEXT,
  "role" "InstitutionTeamRole" NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "InstitutionTeamMember_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "InstitutionTeamMember_institutionId_role_idx" ON "InstitutionTeamMember"("institutionId","role");
ALTER TABLE "InstitutionTeamMember" ADD CONSTRAINT "InstitutionTeamMember_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "InstitutionSimulation" (
  "institutionId" TEXT NOT NULL,
  "simulationId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "InstitutionSimulation_pkey" PRIMARY KEY ("institutionId","simulationId")
);
CREATE INDEX "InstitutionSimulation_simulationId_idx" ON "InstitutionSimulation"("simulationId");
ALTER TABLE "InstitutionSimulation" ADD CONSTRAINT "InstitutionSimulation_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "InstitutionSimulation" ADD CONSTRAINT "InstitutionSimulation_simulationId_fkey" FOREIGN KEY ("simulationId") REFERENCES "Simulation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "SupportTicket" (
  "id" TEXT NOT NULL,
  "subjectId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
  "priority" "SupportPriority" NOT NULL DEFAULT 'NORMAL',
  "createdBy" TEXT NOT NULL,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SupportTicket_status_createdAt_idx" ON "SupportTicket"("status","createdAt");
CREATE INDEX "SupportTicket_subjectId_idx" ON "SupportTicket"("subjectId");
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
