import { sql } from "drizzle-orm";
import {
	boolean,
	date,
	pgTable,
	pgView,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

export * from "./auth-schema.ts";

export const documentTypes = pgTable("document_types", {
	// passport, auto_insurance, tax_return
	key: text().primaryKey(),
	label: text().notNull(),
	// true: a new file supersedes the old one
	replaces: boolean().notNull(),
	// Filled in for new documents of this type. Changing them leaves existing
	// documents alone.
	defaultTags: text().array().notNull().default(sql`'{}'::text[]`),
});

// The people documents belong to. Not every person signs in; a sign-in email
// only links them to an account so the app knows who "you" are. It grants no
// access: that is ALLOWED_EMAILS.
export const people = pgTable(
	"people",
	{
		id: uuid().primaryKey().defaultRandom(),
		name: text().notNull(),
		email: text(),
	},
	(t) => [
		uniqueIndex("people_name_unique").on(sql`lower(${t.name})`),
		uniqueIndex("people_email_unique").on(sql`lower(${t.email})`),
	]
);

export const documents = pgTable("documents", {
	id: uuid().primaryKey().defaultRandom(),
	title: text().notNull(),
	docType: text()
		.notNull()
		.references(() => documentTypes.key),
	// Null: the document belongs to the whole household.
	personId: uuid().references(() => people.id),
	issuer: text(),
	tags: text().array().notNull().default(sql`'{}'::text[]`),
	restricted: boolean().notNull().default(false),
});

// Who can see a restricted document.
export const documentViewers = pgTable(
	"document_viewers",
	{
		documentId: uuid()
			.notNull()
			.references(() => documents.id, { onDelete: "cascade" }),
		email: text().notNull(),
	},
	(t) => [primaryKey({ columns: [t.documentId, t.email] })]
);

export const documentVersions = pgTable("document_versions", {
	id: uuid().primaryKey().defaultRandom(),
	documentId: uuid()
		.notNull()
		.references(() => documents.id, { onDelete: "cascade" }),
	// Parsed from the pasted Drive link.
	driveFileId: text().notNull().unique(),
	effectiveFrom: date(),
	expiresOn: date(),
	notes: text(),
	// Email of the person who added it.
	addedBy: text().notNull(),
	addedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

// The current version is the one with the latest start date that isn't in
// the future. Expired versions stay current so the app can show "Expired".
export const currentVersions = pgView("current_versions", {
	id: uuid().notNull(),
	documentId: uuid().notNull(),
	driveFileId: text().notNull(),
	effectiveFrom: date(),
	expiresOn: date(),
	notes: text(),
	addedBy: text().notNull(),
	addedAt: timestamp({ withTimezone: true }).notNull(),
}).as(sql`
	select distinct on (document_id) *
	from document_versions
	where effective_from is null or effective_from <= current_date
	order by document_id, effective_from desc nulls last, added_at desc
`);
