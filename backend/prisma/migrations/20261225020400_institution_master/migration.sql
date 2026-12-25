-- A protected, credential-free master is allocated atomically for every institution.
ALTER TABLE "InstitutionTeamMember" ADD COLUMN "isMaster" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "InstitutionTeamMember" ADD CONSTRAINT "InstitutionTeamMember_master_role_check" CHECK (NOT "isMaster" OR ("role" = 'ADMIN' AND "active" = TRUE));
CREATE UNIQUE INDEX "InstitutionTeamMember_one_master_per_institution" ON "InstitutionTeamMember" ("institutionId") WHERE "isMaster" = TRUE;

-- Existing accounts keep their role, email, password and access. Reserve a separate
-- uncredentialed master; if an existing contact already has the institution's email,
-- leave the new master's email blank for the platform administrator to configure.
INSERT INTO "InstitutionTeamMember" ("id","institutionId","name","email","role","isMaster","active","createdAt","updatedAt")
SELECT gen_random_uuid()::text, s."id", 'Master institucional',
       CASE WHEN s."email" IS NOT NULL AND BTRIM(s."email") <> ''
          AND NOT EXISTS (SELECT 1 FROM "InstitutionTeamMember" t
                         WHERE t."institutionId" = s."id" AND LOWER(BTRIM(t."email")) = LOWER(BTRIM(s."email")))
       THEN LOWER(BTRIM(s."email")) ELSE NULL END,
       'ADMIN', TRUE, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Student" s
WHERE s."role" = 'INSTITUTION'
  AND NOT EXISTS (SELECT 1 FROM "InstitutionTeamMember" t WHERE t."institutionId" = s."id" AND t."isMaster" = TRUE);
