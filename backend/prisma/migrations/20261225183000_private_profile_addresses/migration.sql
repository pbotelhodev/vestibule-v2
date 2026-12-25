CREATE TABLE "StudentAddress" ("ownerId" TEXT NOT NULL, "data" JSONB NOT NULL, CONSTRAINT "StudentAddress_pkey" PRIMARY KEY ("ownerId"));
ALTER TABLE "StudentAddress" ADD CONSTRAINT "StudentAddress_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StaffAddress" ("ownerId" TEXT NOT NULL, "data" JSONB NOT NULL, CONSTRAINT "StaffAddress_pkey" PRIMARY KEY ("ownerId"));
ALTER TABLE "StaffAddress" ADD CONSTRAINT "StaffAddress_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "StaffAccess"("studentId") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "InstitutionMemberAddress" ("ownerId" TEXT NOT NULL, "data" JSONB NOT NULL, CONSTRAINT "InstitutionMemberAddress_pkey" PRIMARY KEY ("ownerId"));
ALTER TABLE "InstitutionMemberAddress" ADD CONSTRAINT "InstitutionMemberAddress_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "InstitutionTeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
