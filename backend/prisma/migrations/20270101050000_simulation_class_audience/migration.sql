-- Additive: preserve legacy single-class field and all attempt/run history.
CREATE UNIQUE INDEX "Simulation_id_ownerInstitutionId_key" ON "Simulation"("id", "ownerInstitutionId");
CREATE UNIQUE INDEX "InstitutionClass_id_institutionId_key" ON "InstitutionClass"("id", "institutionId");
CREATE TABLE "SimulationAudienceClass" (
 "simulationId" TEXT NOT NULL,
 "classId" TEXT NOT NULL,
 "institutionId" TEXT NOT NULL,
 CONSTRAINT "SimulationAudienceClass_pkey" PRIMARY KEY ("simulationId", "classId"),
 CONSTRAINT "SimulationAudienceClass_simulationId_institutionId_fkey" FOREIGN KEY ("simulationId","institutionId") REFERENCES "Simulation"("id","ownerInstitutionId") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "SimulationAudienceClass_classId_institutionId_fkey" FOREIGN KEY ("classId","institutionId") REFERENCES "InstitutionClass"("id","institutionId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SimulationAudienceClass_classId_institutionId_idx" ON "SimulationAudienceClass"("classId","institutionId");
-- Refuse an inconsistent legacy row rather than accidentally widening its audience.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM "Simulation" s LEFT JOIN "InstitutionClass" c ON c.id=s."audienceClassId" WHERE s."audienceClassId" IS NOT NULL AND (s."ownerInstitutionId" IS NULL OR c.id IS NULL OR c."institutionId"<>s."ownerInstitutionId")) THEN RAISE EXCEPTION 'Invalid legacy class audience; review before migration'; END IF;
END $$;
INSERT INTO "SimulationAudienceClass" ("simulationId","classId","institutionId") SELECT id,"audienceClassId","ownerInstitutionId" FROM "Simulation" WHERE "audienceClassId" IS NOT NULL;
