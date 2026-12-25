CREATE TABLE "PhoneVerificationChallenge" (
 "id" TEXT NOT NULL PRIMARY KEY, "bindingKind" TEXT NOT NULL, "bindingId" TEXT NOT NULL, "phone" TEXT NOT NULL,
 "codeHash" TEXT NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0, "expiresAt" TIMESTAMP(3) NOT NULL,
 "verifiedAt" TIMESTAMP(3), "proofHash" TEXT, "consumedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PhoneVerificationChallenge_attempts_check" CHECK ("attempts" BETWEEN 0 AND 5)
);
CREATE UNIQUE INDEX "PhoneVerificationChallenge_proofHash_key" ON "PhoneVerificationChallenge"("proofHash");
CREATE INDEX "PhoneVerificationChallenge_phone_createdAt_idx" ON "PhoneVerificationChallenge"("phone","createdAt");
CREATE INDEX "PhoneVerificationChallenge_bindingKind_bindingId_createdAt_idx" ON "PhoneVerificationChallenge"("bindingKind","bindingId","createdAt");
CREATE TABLE "VerifiedPhoneOwnership" (
 "phone" TEXT NOT NULL PRIMARY KEY, "ownerKind" TEXT NOT NULL, "ownerId" TEXT NOT NULL,
 "verifiedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "VerifiedPhoneOwnership_ownerKind_ownerId_key" ON "VerifiedPhoneOwnership"("ownerKind","ownerId");