CREATE TABLE "AdvertiserCampaign" (
    "id" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "website" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "mediaBytes" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "lookupHash" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "reviewNote" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "startsAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdvertiserCampaign_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AdvertiserCampaign_status_check" CHECK ("status" IN ('PENDING','APPROVED','PAUSED','REJECTED')),
    CONSTRAINT "AdvertiserCampaign_media_check" CHECK ("mediaType" IN ('image/png','image/jpeg','image/webp','video/mp4','video/webm') AND "mediaBytes" BETWEEN 1 AND 12582912),
    CONSTRAINT "AdvertiserCampaign_period_check" CHECK ("status" <> 'APPROVED' OR ("startsAt" IS NOT NULL AND "expiresAt" IS NOT NULL AND "expiresAt">"startsAt"))
);
CREATE INDEX "AdvertiserCampaign_status_expiresAt_idx" ON "AdvertiserCampaign"("status","expiresAt");
CREATE INDEX "AdvertiserCampaign_email_createdAt_idx" ON "AdvertiserCampaign"("email","createdAt");
CREATE INDEX "AdvertiserCampaign_createdAt_idx" ON "AdvertiserCampaign"("createdAt");

