BEGIN;
-- Job titles are descriptive institutional functions; authorization remains tied to role.
CREATE TYPE "InstitutionJobTitle" AS ENUM ('DIRECTOR', 'COORDINATOR', 'SUPERVISOR', 'TEACHER');
ALTER TABLE "InstitutionTeamMember" ADD COLUMN "jobTitle" "InstitutionJobTitle";
-- Teacher is unambiguous; leave management titles unspecified rather than inventing a title.
UPDATE "InstitutionTeamMember" SET "jobTitle"='TEACHER' WHERE "role"='TEACHER' AND NOT "isMaster";
ALTER TABLE "InstitutionTeamMember"
 ADD CONSTRAINT "InstitutionTeamMember_jobTitle_role_check" CHECK (
 "jobTitle" IS NULL OR (
   NOT "isMaster" AND (
    ("role"='TEACHER' AND "jobTitle"='TEACHER')
    OR ("role"='MANAGER' AND "jobTitle" IN ('DIRECTOR','COORDINATOR','SUPERVISOR'))
   )
 )
 );
COMMIT;
