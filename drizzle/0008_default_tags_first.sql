-- Put each type's default tags first, since the first tag decides where a
-- document is listed, and drop repeated tags. Tags that differ only in case or
-- surrounding spaces are repeats: the default's spelling wins, then the first.
UPDATE "documents"
SET "tags" = "ordered"."tags"
FROM (
	SELECT "id", array_agg("tag" ORDER BY "source", "position") AS "tags"
	FROM (
		SELECT DISTINCT ON ("d"."id", lower(btrim("t"."tag")))
			"d"."id", btrim("t"."tag") AS "tag", "t"."source", "t"."position"
		FROM "documents" AS "d"
		JOIN "document_types" ON "document_types"."key" = "d"."doc_type"
		CROSS JOIN LATERAL (
			SELECT 1 AS "source", "default"."tag", "default"."position"
			FROM unnest("document_types"."default_tags")
				WITH ORDINALITY AS "default" ("tag", "position")
			UNION ALL
			SELECT 2, "own"."tag", "own"."position"
			FROM unnest("d"."tags") WITH ORDINALITY AS "own" ("tag", "position")
		) AS "t"
		WHERE btrim("t"."tag") <> ''
		ORDER BY "d"."id", lower(btrim("t"."tag")), "t"."source", "t"."position"
	) AS "unique_tags"
	GROUP BY "id"
) AS "ordered"
WHERE "documents"."id" = "ordered"."id"
	AND "documents"."tags" IS DISTINCT FROM "ordered"."tags";
