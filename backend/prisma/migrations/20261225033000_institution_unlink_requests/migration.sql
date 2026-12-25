CREATE TABLE "InstitutionUnlinkRequest" (
  "id" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "status" "InstitutionMembershipStatus" NOT NULL DEFAULT 'PENDING',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewedBy" TEXT,
  "reviewReason" TEXT,
  CONSTRAINT "InstitutionUnlinkRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "InstitutionUnlinkRequest_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "InstitutionMembershipRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "InstitutionUnlinkRequest_membershipId_status_createdAt_idx" ON "InstitutionUnlinkRequest"("membershipId","status","createdAt");
CREATE UNIQUE INDEX "InstitutionUnlinkRequest_one_pending" ON "InstitutionUnlinkRequest"("membershipId") WHERE "status" = 'PENDING';
