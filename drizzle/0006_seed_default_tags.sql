-- Default tags for the starter document types. Receipt and other are too broad
-- for any. Existing documents keep the tags they have.
UPDATE "document_types" SET "default_tags" = "seed"."tags"
FROM (VALUES
	('passport', '{id,travel}'::text[]),
	('visa', '{id,travel}'),
	('drivers_license', '{id,car}'),
	('state_id', '{id}'),
	('birth_certificate', '{id}'),
	('vehicle_registration', '{car}'),
	('auto_insurance', '{insurance,car}'),
	('home_insurance', '{insurance,home}'),
	('health_insurance', '{insurance,health}'),
	('life_insurance', '{insurance}'),
	('medical_record', '{health}'),
	('tax_return', '{tax}'),
	('will', '{legal}')
) AS "seed" ("key", "tags")
WHERE "document_types"."key" = "seed"."key";
