-- Add each type's default tags to the documents that already exist. Tags a
-- document has stay as they are, in front; a default that differs only in case
-- or surrounding spaces counts as already there.
UPDATE "documents"
SET "tags" = "documents"."tags" || "missing"."tags"
FROM (
	SELECT "d"."id", array_agg("t"."tag" ORDER BY "t"."position") AS "tags"
	FROM "documents" AS "d"
	JOIN "document_types" ON "document_types"."key" = "d"."doc_type"
	CROSS JOIN LATERAL unnest("document_types"."default_tags")
		WITH ORDINALITY AS "t" ("tag", "position")
	WHERE NOT EXISTS (
		SELECT 1 FROM unnest("d"."tags") AS "own" ("tag")
		WHERE lower(btrim("own"."tag")) = lower(btrim("t"."tag"))
	)
	GROUP BY "d"."id"
) AS "missing"
WHERE "documents"."id" = "missing"."id";
