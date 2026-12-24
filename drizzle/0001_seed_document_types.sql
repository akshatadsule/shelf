-- Starter document types. replaces = true: a new file supersedes the old one.
INSERT INTO "document_types" ("key", "label", "replaces") VALUES
	('passport', 'Passport', true),
	('drivers_license', 'Driver''s license', true),
	('state_id', 'State ID', true),
	('visa', 'Visa', true),
	('vehicle_registration', 'Vehicle registration', true),
	('auto_insurance', 'Auto insurance', true),
	('home_insurance', 'Home insurance', true),
	('health_insurance', 'Health insurance', true),
	('life_insurance', 'Life insurance', true),
	('will', 'Will', true),
	('birth_certificate', 'Birth certificate', false),
	('tax_return', 'Tax return', false),
	('medical_record', 'Medical record', false),
	('receipt', 'Receipt', false),
	('other', 'Other', false)
ON CONFLICT ("key") DO NOTHING;
