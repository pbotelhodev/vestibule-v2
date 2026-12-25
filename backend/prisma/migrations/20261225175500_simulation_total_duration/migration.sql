ALTER TABLE "Simulation" ADD COLUMN "totalTimeSeconds" INTEGER;
ALTER TABLE "Simulation" ADD CONSTRAINT "Simulation_totalTimeSeconds_valid" CHECK ("totalTimeSeconds" IS NULL OR ("totalTimeSeconds" BETWEEN 60 AND 86400 AND "totalTimeSeconds" % 60 = 0));
