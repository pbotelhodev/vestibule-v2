BEGIN;
-- Keep historical Student primary keys; scope by stable institution ID, never mutable slug.
ALTER TABLE "Student" ADD COLUMN "accountScope" TEXT NOT NULL DEFAULT 'PERSONAL';
UPDATE "Student" s SET "accountScope" = 'NON_STUDENT'
WHERE s."role" <> 'STUDENT' OR (
  s."passwordHash" IS NULL AND s."googleId" IS NULL
  AND EXISTS (SELECT 1 FROM "StaffAccess" staff WHERE staff."studentId" = s.id)
);
UPDATE "Student" s SET "accountScope" = 'SCHOOL:' || school.id
FROM "Student" school
WHERE s."role"='STUDENT' AND s."accountScope"='PERSONAL'
AND s."studentType"='INSTITUTIONAL' AND school."role"='INSTITUTION'
AND lower(s."institutionCode")=lower(school."institutionCode");
-- Fail closed on stale institutional codes pending manual repair.
UPDATE "Student" SET "accountScope"='SCHOOL:orphan:' || id
WHERE "role"='STUDENT' AND "studentType"='INSTITUTIONAL'
AND "institutionCode" IS NOT NULL AND "accountScope"='PERSONAL';
-- Legacy personal accounts with study/billing history must not become school-only just
-- because a pending link exists. Clone only their login/profile into a separate school
-- account and move the pending request; retain all existing personal records and ID.

DROP INDEX "Student_email_key";
-- Approved mixed accounts were historically one Student row. Retain the existing
-- ID as the PERSONAL profile, preserving all paid plans and personal data/records.
-- Create the school profile only when personal study or billing evidence exists;
-- students who were exclusively institutional keep the original ID and no new profile.
-- Preflight: ambiguous school history must not be reassigned to an unrelated school.
DO $$
BEGIN
 IF EXISTS (
  SELECT 1 FROM "Student" s
  JOIN "Attempt" a ON a."studentId"=s.id AND a."institutionId" IS NOT NULL
  WHERE s."role"='STUDENT' AND s."accountScope" LIKE 'SCHOOL:%'
   AND s."accountScope"<>'SCHOOL:'||a."institutionId"
 ) THEN RAISE EXCEPTION 'Institutional attempt scope is ambiguous; resolve before splitting accounts'; END IF;
 IF EXISTS (
  SELECT 1 FROM "Student" s JOIN "InstitutionMembershipRequest" r ON r."studentId"=s.id
  WHERE s."role"='STUDENT' AND s."accountScope" LIKE 'SCHOOL:%' AND r.status='APPROVED'
   AND s."accountScope"<>'SCHOOL:'||r."institutionId"
 ) THEN RAISE EXCEPTION 'Approved membership scope is ambiguous; resolve before splitting accounts'; END IF;
END $$;
CREATE TEMP TABLE "_vest_mixed_approved_accounts" ON COMMIT DROP AS
SELECT s.id AS old_id, gen_random_uuid()::text AS new_id,school.id AS school_id,
       school."institutionCode" AS school_code,
       (SELECT min(r."createdAt") FROM "InstitutionMembershipRequest" r
        WHERE r."studentId"=s.id AND r."institutionId"=school.id AND r.status='APPROVED') AS enrolled_at
FROM "Student" s JOIN "Student" school ON s."accountScope"='SCHOOL:'||school.id
WHERE s."role"='STUDENT' AND school."role"='INSTITUTION' AND s."studentType"='INSTITUTIONAL'
AND EXISTS (SELECT 1 FROM "InstitutionMembershipRequest" r
  WHERE r."studentId"=s.id AND r."institutionId"=school.id AND r.status='APPROVED')
AND (
 s."planActive"<>'FREE' OR s."planStartedAt" IS NOT NULL OR s."planExpiresAt" IS NOT NULL
 OR coalesce(s."planPaidCents",0)>0
 OR EXISTS (SELECT 1 FROM "Attempt" a WHERE a."studentId"=s.id AND a."institutionId" IS NULL)
 OR EXISTS (SELECT 1 FROM "BillingInvoice" b WHERE b."accountId"=s.id)
 OR EXISTS (SELECT 1 FROM "CouponRedemption" c WHERE c."buyerId"=s.id)
);
INSERT INTO "Student"("id","name","nickname","email","passwordHash","accountScope","role","status","statusReason","deletedAt","statusBeforeDeletion","authProvider","studentType","institutionCode","phone","emailVerifiedAt","createdAt","updatedAt")
SELECT p.new_id,s.name,s.nickname,s.email,s."passwordHash",'SCHOOL:'||p.school_id,'STUDENT',s.status,s."statusReason",s."deletedAt",s."statusBeforeDeletion",'LOCAL','INSTITUTIONAL',p.school_code,s.phone,s."emailVerifiedAt",coalesce(p.enrolled_at,s."createdAt"),CURRENT_TIMESTAMP
FROM "_vest_mixed_approved_accounts" p JOIN "Student" s ON s.id=p.old_id;
-- School membership IDs, unlink request IDs, and attempt IDs are immutable.
UPDATE "InstitutionMembershipRequest" r SET "studentId"=p.new_id
FROM "_vest_mixed_approved_accounts" p
WHERE r."studentId"=p.old_id AND r."institutionId"=p.school_id;
-- Move only an attempt that demonstrably belongs to this institution.
UPDATE "Attempt" a SET "studentId"=p.new_id
FROM "_vest_mixed_approved_accounts" p
WHERE a."studentId"=p.old_id AND a."institutionId"=p.school_id;
UPDATE "AttemptRemovalRequest" r SET "studentId"=p.new_id
FROM "_vest_mixed_approved_accounts" p JOIN "Attempt" a ON a."studentId"=p.new_id AND a."institutionId"=p.school_id
WHERE r."attemptId"=a.id AND r."studentId"=p.old_id;
-- Account recovery grants must not cross the newly established boundary.
UPDATE "InstitutionPasswordReset" r SET "studentId"=p.new_id,
 "expiresAt"=LEAST(r."expiresAt",CURRENT_TIMESTAMP)
FROM "_vest_mixed_approved_accounts" p
WHERE r."studentId"=p.old_id AND r."institutionId"=p.school_id;
UPDATE "EmailChangeRequest" r SET "expiresAt"=LEAST(r."expiresAt",CURRENT_TIMESTAMP)
FROM "_vest_mixed_approved_accounts" p WHERE r."studentId"=p.old_id AND r."completedAt" IS NULL;
DELETE FROM "StudentSession" session USING "_vest_mixed_approved_accounts" p
WHERE session."studentId"=p.old_id;
UPDATE "Student" s SET "accountScope"='PERSONAL',"studentType"='INDIVIDUAL',"institutionCode"=NULL,"updatedAt"=CURRENT_TIMESTAMP
FROM "_vest_mixed_approved_accounts" p WHERE s.id=p.old_id;
-- Keep a non-sensitive mapping for support and future reconciliation; historical audit records are untouched.
INSERT INTO "StaffAudit"(id,"actorStudentId",action,"targetType","targetId",details,"createdAt")
SELECT gen_random_uuid()::text,'system:account-scope-migration','MIGRATE_STUDENT_ACCOUNT_SCOPE','STUDENT',p.old_id,
jsonb_build_object('personalAccountId',p.old_id,'schoolAccountId',p.new_id,'institutionId',p.school_id),CURRENT_TIMESTAMP
FROM "_vest_mixed_approved_accounts" p;
-- Pending personal/registration rows are handled separately below.

WITH pending AS MATERIALIZED (
 SELECT DISTINCT ON (s.id,r."institutionId") s.id AS old_id, gen_random_uuid()::text AS new_id,
 r."institutionId" AS school_id
 FROM "Student" s JOIN "InstitutionMembershipRequest" r ON r."studentId"=s.id
 WHERE s."role"='STUDENT' AND s."accountScope"='PERSONAL'
 AND r.status='PENDING' AND (
 s."planActive"<>'FREE' OR s."planStartedAt" IS NOT NULL OR s."planExpiresAt" IS NOT NULL
 OR EXISTS (SELECT 1 FROM "Attempt" a WHERE a."studentId"=s.id AND a."institutionId" IS NULL)
 OR EXISTS (SELECT 1 FROM "BillingInvoice" b WHERE b."accountId"=s.id)
 OR EXISTS (SELECT 1 FROM "CouponRedemption" c WHERE c."buyerId"=s.id)
 OR coalesce(s."planPaidCents",0)>0
 OR s."googleId" IS NOT NULL
 OR (SELECT count(DISTINCT m."institutionId") FROM "InstitutionMembershipRequest" m WHERE m."studentId"=s.id AND m.status='PENDING')>1
 )
 ORDER BY s.id,r."institutionId",r."createdAt" DESC,r.id DESC
), created AS (
 INSERT INTO "Student"("id","name","nickname","email","passwordHash","accountScope","role","status","statusReason","deletedAt","authProvider","studentType","createdAt","updatedAt")
 SELECT p.new_id,s.name,s.nickname,s.email,s."passwordHash",'SCHOOL:'||p.school_id,'STUDENT',s.status,s."statusReason",s."deletedAt",'LOCAL','INDIVIDUAL',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
 FROM pending p JOIN "Student" s ON s.id=p.old_id
 RETURNING id
)
UPDATE "InstitutionMembershipRequest" r SET "studentId"=p.new_id
FROM pending p JOIN created c ON c.id=p.new_id WHERE r."studentId"=p.old_id AND r."institutionId"=p.school_id AND r.status='PENDING';
-- Existing pending registration without personal history remains the same account.

UPDATE "Student" s SET "accountScope"='SCHOOL:' || request."institutionId"
FROM (
 SELECT DISTINCT ON ("studentId") "studentId","institutionId"
 FROM "InstitutionMembershipRequest" WHERE status='PENDING'
 ORDER BY "studentId","createdAt" DESC,id DESC
) request
WHERE s.id=request."studentId" AND s."role"='STUDENT' AND s."accountScope"='PERSONAL';
CREATE UNIQUE INDEX "Student_email_accountScope_key" ON "Student"("email","accountScope");
-- Prevent mixed-case duplicates from non-API callers; abort rather than merge legacy collisions.
CREATE UNIQUE INDEX "Student_email_accountScope_ci_key" ON "Student"(lower("email"),"accountScope");
CREATE TABLE "StudentLoginGrant" (
 "tokenHash" TEXT NOT NULL PRIMARY KEY,
 "studentId" TEXT NOT NULL REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "tenantId" TEXT,
 "fingerprint" TEXT NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "StudentLoginGrant_expiresAt_idx" ON "StudentLoginGrant"("expiresAt");
CREATE INDEX "StudentLoginGrant_studentId_idx" ON "StudentLoginGrant"("studentId");

COMMIT;
