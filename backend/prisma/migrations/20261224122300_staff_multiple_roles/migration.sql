ALTER TABLE "StaffAccess" ADD COLUMN "roles" "StaffRole"[] NOT NULL DEFAULT ARRAY[]::"StaffRole"[];
UPDATE "StaffAccess" SET "roles" = ARRAY["role"];

-- Legacy single-role inserts (including older seed files) remain valid. All application
-- writes specify the authoritative role array and primary role together.
CREATE FUNCTION "staff_default_roles"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF cardinality(NEW."roles") = 0 THEN
    NEW."roles" := ARRAY[NEW."role"];
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "StaffAccess_default_roles" BEFORE INSERT ON "StaffAccess"
FOR EACH ROW EXECUTE FUNCTION "staff_default_roles"();

ALTER TABLE "StaffAccess" DROP CONSTRAINT "StaffAccess_promo_code_check";
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_roles_check" CHECK (
  cardinality("roles") BETWEEN 1 AND 3 AND "role" = "roles"[1]
  AND array_position("roles", NULL) IS NULL
  AND cardinality(array_positions("roles",'ADMIN'::"StaffRole")) <= 1
  AND cardinality(array_positions("roles",'SALES'::"StaffRole")) <= 1
  AND cardinality(array_positions("roles",'AFFILIATE'::"StaffRole")) <= 1
  AND cardinality(array_positions("roles",'CONTENT'::"StaffRole")) <= 1
  AND (("role" = 'ADMIN' AND cardinality("roles") = 1)
       OR ("role" <> 'ADMIN' AND NOT ('ADMIN'::"StaffRole" = ANY("roles"))))
);
ALTER TABLE "StaffAccess" ADD CONSTRAINT "StaffAccess_promo_code_check" CHECK (
  ((("roles" && ARRAY['SALES','AFFILIATE']::"StaffRole"[])) AND "promoCode" IS NOT NULL AND "promoCode" ~ '^[A-Z0-9_-]{1,64}$')
  OR (NOT ("roles" && ARRAY['SALES','AFFILIATE']::"StaffRole"[]) AND "promoCode" IS NULL AND "commissionBps" = 0)
);
