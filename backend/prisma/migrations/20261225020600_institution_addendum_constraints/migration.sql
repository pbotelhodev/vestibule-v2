ALTER TABLE "InstitutionChangeRequest" DROP CONSTRAINT "InstitutionChangeRequest_resource_check";
ALTER TABLE "InstitutionChangeRequest" ADD CONSTRAINT "InstitutionChangeRequest_resource_check" CHECK (
    ("action"='CREATE_INSTITUTION' AND "resourceId" IS NULL)
    OR ("action" IN ('UPDATE_LEAD','ARCHIVE_LEAD') AND "institutionId" IS NULL AND "resourceId" IS NOT NULL)
    OR ("action"='CONVERT_LEAD' AND "resourceId" IS NOT NULL AND (("status"='APPROVED' AND "institutionId" IS NOT NULL) OR ("status" IN ('PENDING','REJECTED') AND "institutionId" IS NULL)))
    OR ("action" IN ('UPDATE_INSTITUTION','UPDATE_PROFILE','CREATE_TEAM','ASSIGN_SIMULATION') AND "institutionId" IS NOT NULL)
    OR ("action" IN ('UPDATE_TEAM','UNASSIGN_SIMULATION') AND "institutionId" IS NOT NULL AND "resourceId" IS NOT NULL)
    OR ("action"='CONTRACT_ADDENDUM' AND "institutionId" IS NOT NULL AND "resourceId" IS NULL)
);
-- A school can have only one pending expansion request, even under concurrent writes.
CREATE UNIQUE INDEX "InstitutionChangeRequest_pending_addendum_uq" ON "InstitutionChangeRequest"("institutionId")
  WHERE "action"='CONTRACT_ADDENDUM' AND "status"='PENDING';
