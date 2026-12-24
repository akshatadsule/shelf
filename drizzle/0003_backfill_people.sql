-- Turn the free-text person on each document into a row in people. Names that
-- differ only in case or surrounding spaces become one person. "Household"
-- and blank names stay null, which means the whole household.
INSERT INTO "people" ("name")
SELECT DISTINCT ON (lower(btrim("person"))) btrim("person")
FROM "documents"
WHERE btrim("person") <> '' AND lower(btrim("person")) <> 'household'
ORDER BY lower(btrim("person")), btrim("person") DESC
ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE "documents"
SET "person_id" = "people"."id"
FROM "people"
WHERE lower(btrim("documents"."person")) = lower("people"."name");
