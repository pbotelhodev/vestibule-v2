-- Additive: no content mutation/backfill in schema deployment.
CREATE TABLE "SimulationContentRevision"(
 "id" TEXT NOT NULL PRIMARY KEY, "simulationId" TEXT NOT NULL, "versionNumber" INTEGER NOT NULL CHECK("versionNumber">0),
 "contentHash" TEXT NOT NULL CHECK("contentHash" ~ '^[0-9a-f]{64}$'), "payload" JSONB NOT NULL, "evidence" JSONB NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviewedBy" TEXT NOT NULL,
 CONSTRAINT "SimulationContentRevision_simulationId_fkey" FOREIGN KEY("simulationId") REFERENCES "Simulation"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SimulationContentRevision_simulationId_versionNumber_key" ON "SimulationContentRevision"("simulationId","versionNumber");
CREATE UNIQUE INDEX "SimulationContentRevision_simulationId_contentHash_key" ON "SimulationContentRevision"("simulationId","contentHash");
CREATE UNIQUE INDEX "SimulationContentRevision_id_simulationId_key" ON "SimulationContentRevision"("id","simulationId");
CREATE TABLE "SimulationContentHead"(
 "simulationId" TEXT NOT NULL PRIMARY KEY,"activeRevisionId" TEXT NOT NULL,"baselineRevisionId" TEXT NOT NULL,
 "requireToken" BOOLEAN NOT NULL DEFAULT false,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SimulationContentHead_simulationId_fkey" FOREIGN KEY("simulationId") REFERENCES "Simulation"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "SimulationContentHead_activeRevisionId_simulationId_fkey" FOREIGN KEY("activeRevisionId","simulationId") REFERENCES "SimulationContentRevision"("id","simulationId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "SimulationContentHead_baselineRevisionId_simulationId_fkey" FOREIGN KEY("baselineRevisionId","simulationId") REFERENCES "SimulationContentRevision"("id","simulationId") ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK("requireToken" OR "activeRevisionId"="baselineRevisionId")
);
ALTER TABLE "Attempt" ADD COLUMN "contentRevisionId" TEXT;
ALTER TABLE "Attempt" ADD CONSTRAINT "Attempt_contentRevisionId_simulationId_fkey" FOREIGN KEY("contentRevisionId","simulationId") REFERENCES "SimulationContentRevision"("id","simulationId") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE FUNCTION reject_content_revision_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Content revision is immutable'; END; $$;
CREATE TRIGGER "ContentRevisionImmutable" BEFORE UPDATE OR DELETE ON "SimulationContentRevision" FOR EACH ROW EXECUTE FUNCTION reject_content_revision_mutation();
CREATE FUNCTION protect_content_revision_head() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Content revision head baseline is immutable'; END IF;
 IF NEW."baselineRevisionId"<>OLD."baselineRevisionId" OR NEW."simulationId"<>OLD."simulationId" OR (OLD."requireToken" AND NOT NEW."requireToken") THEN RAISE EXCEPTION 'Content revision head baseline is immutable'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER "ContentHeadBaselineImmutable" BEFORE UPDATE OR DELETE ON "SimulationContentHead" FOR EACH ROW EXECUTE FUNCTION protect_content_revision_head();
CREATE FUNCTION protect_attempt_content_revision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF OLD."contentRevisionId" IS NOT NULL AND NEW."contentRevisionId" IS DISTINCT FROM OLD."contentRevisionId" THEN RAISE EXCEPTION 'Attempt already pinned'; END IF;
 RETURN NEW; END; $$;
CREATE TRIGGER "AttemptContentRevisionImmutable" BEFORE UPDATE OF "contentRevisionId" ON "Attempt" FOR EACH ROW EXECUTE FUNCTION protect_attempt_content_revision();


-- Preserve canonical IDs, keys and media set while versioned.
CREATE FUNCTION reject_versioned_question_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ DECLARE sid TEXT; BEGIN
 IF TG_OP='INSERT' THEN sid=NEW."simulationId"; ELSE sid=OLD."simulationId"; END IF;
 IF EXISTS(SELECT 1 FROM "SimulationContentHead" WHERE "simulationId"=sid) THEN RAISE EXCEPTION 'Versioned canonical question is frozen'; END IF;
 IF TG_OP='UPDATE' AND NEW."simulationId" IS DISTINCT FROM OLD."simulationId" AND EXISTS(SELECT 1 FROM "SimulationContentHead" WHERE "simulationId"=NEW."simulationId") THEN RAISE EXCEPTION 'Versioned canonical question is frozen'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
CREATE TRIGGER "FreezeVersionedQuestion" BEFORE INSERT OR UPDATE OR DELETE ON "Question" FOR EACH ROW EXECUTE FUNCTION reject_versioned_question_mutation();
CREATE FUNCTION reject_versioned_alternative_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ DECLARE qid TEXT; BEGIN
 IF TG_OP='INSERT' THEN qid=NEW."questionId"; ELSE qid=OLD."questionId"; END IF;
 IF EXISTS(SELECT 1 FROM "Question" q JOIN "SimulationContentHead" h ON h."simulationId"=q."simulationId" WHERE q.id=qid) THEN RAISE EXCEPTION 'Versioned canonical alternative is frozen'; END IF;
 IF TG_OP='UPDATE' AND NEW."questionId" IS DISTINCT FROM OLD."questionId" AND EXISTS(SELECT 1 FROM "Question" q JOIN "SimulationContentHead" h ON h."simulationId"=q."simulationId" WHERE q.id=NEW."questionId") THEN RAISE EXCEPTION 'Versioned canonical alternative is frozen'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
CREATE TRIGGER "FreezeVersionedAlternative" BEFORE INSERT OR UPDATE OR DELETE ON "Alternative" FOR EACH ROW EXECUTE FUNCTION reject_versioned_alternative_mutation();

-- Reject obsolete servers or unpinned direct writes after activation; no silent fallback.
CREATE FUNCTION require_activated_content_revision() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF NEW."contentRevisionId" IS NULL AND EXISTS(SELECT 1 FROM "SimulationContentHead" h WHERE h."simulationId"=NEW."simulationId" AND h."requireToken") THEN RAISE EXCEPTION 'Activated content revision requires attempt pin'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "RequireActivatedContentRevision" BEFORE INSERT ON "Attempt" FOR EACH ROW EXECUTE FUNCTION require_activated_content_revision();
-- Freeze metadata participating in version invariants, leaving publication/access status independent.
CREATE FUNCTION protect_versioned_simulation_content() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM "SimulationContentHead" WHERE "simulationId"=OLD.id)
 AND ROW(NEW.id,NEW.title,NEW.description,NEW.subject,NEW."enemYear",NEW."timePerQuestionsSecond",NEW."totalTimeSeconds",NEW."references",NEW."ownerInstitutionId",NEW."createdByInstitutionMemberId",NEW."audienceClassId")
  IS DISTINCT FROM ROW(OLD.id,OLD.title,OLD.description,OLD.subject,OLD."enemYear",OLD."timePerQuestionsSecond",OLD."totalTimeSeconds",OLD."references",OLD."ownerInstitutionId",OLD."createdByInstitutionMemberId",OLD."audienceClassId")
 THEN RAISE EXCEPTION 'Versioned simulation canonical content is frozen'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER "FreezeVersionedSimulationContent" BEFORE UPDATE ON "Simulation" FOR EACH ROW EXECUTE FUNCTION protect_versioned_simulation_content();
