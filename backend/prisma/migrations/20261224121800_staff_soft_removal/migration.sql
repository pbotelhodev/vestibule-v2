ALTER TABLE "StaffAccess" ADD COLUMN "removedAt" TIMESTAMP(3);
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_removed_inactive_check" CHECK ("removedAt" IS NULL OR "active" = false);
