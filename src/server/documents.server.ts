import type { SQL } from "drizzle-orm";
import {
	and,
	asc,
	count,
	desc,
	eq,
	exists,
	getTableColumns,
	or,
	sql,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "#/db/schema.ts";
import { DOCUMENT_TYPE_KEY } from "#/lib/document-types.ts";
import { ShelfError } from "./errors.ts";
import { personExists } from "./people.server.ts";

const {
	currentVersions,
	documents,
	documentTypes,
	documentVersions,
	documentViewers,
	people,
} = schema;

// Works with the app's node-postgres db and the PGlite db from createTestDb().
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DocumentType {
	// Tags the add form starts with for this type.
	defaultTags: string[];
	key: string;
	label: string;
	replaces: boolean;
}

export interface CurrentVersion {
	driveFileId: string;
	effectiveFrom: string | null;
	expiresOn: string | null;
	id: string;
}

export interface DocumentSummary {
	current: CurrentVersion | null;
	// Whole days until the current file expires; negative once it has.
	daysLeft: number | null;
	docType: string;
	docTypeLabel: string;
	// Every registered file: current, earlier and upcoming.
	driveFileIds: string[];
	// True when a newer file is registered but hasn't started yet.
	hasUpcoming: boolean;
	id: string;
	isExpired: boolean;
	issuer: string | null;
	// The person's name. Null means the whole household.
	person: string | null;
	personId: string | null;
	restricted: boolean;
	tags: string[];
	title: string;
	versionCount: number;
}

export interface Version {
	addedAt: string;
	addedBy: string;
	driveFileId: string;
	effectiveFrom: string | null;
	expiresOn: string | null;
	id: string;
	notes: string | null;
}

export interface DocumentDetail extends DocumentSummary {
	currentVersionId: string | null;
	docTypeReplaces: boolean;
	versions: Version[];
}

export interface DocumentTypeInput {
	defaultTags?: string[];
	key: string;
	label: string;
	replaces: boolean;
}

export interface DocumentInput {
	docType: string;
	issuer?: string | null;
	personId?: string | null;
	tags?: string[];
	title: string;
}

export interface VersionInput {
	driveFileId: string;
	effectiveFrom?: string | null;
	expiresOn?: string | null;
	notes?: string | null;
}

export interface VersionUpdate {
	effectiveFrom: string | null;
	expiresOn: string | null;
	notes: string | null;
}

const documentNotFound = () =>
	new ShelfError("NOT_FOUND", "Document not found");
const versionNotFound = () => new ShelfError("NOT_FOUND", "Version not found");
const typeNotFound = () =>
	new ShelfError("NOT_FOUND", "Document type not found");
const unknownType = () =>
	new ShelfError("INVALID", "Choose an existing document type");
const unknownPerson = () =>
	new ShelfError("INVALID", "Choose an existing person");

// The one visibility rule: a document is visible when it isn't restricted, or
// when the viewer is listed in document_viewers. Use it in every document and
// version read and write.
export function visibleTo(db: Db, viewer: string): SQL {
	const email = viewer.trim().toLowerCase();
	return (
		or(
			eq(documents.restricted, false),
			exists(
				db
					.select({ one: sql`1` })
					.from(documentViewers)
					.where(
						and(
							eq(documentViewers.documentId, documents.id),
							eq(sql`lower(${documentViewers.email})`, email)
						)
					)
			)
		) ?? sql`false`
	);
}

function assertDateOrder(
	effectiveFrom: string | null | undefined,
	expiresOn: string | null | undefined
) {
	if (effectiveFrom && expiresOn && expiresOn < effectiveFrom) {
		throw new ShelfError(
			"INVALID",
			"The expiry date can't be before the start date"
		);
	}
}

async function typeExists(db: Db, key: string) {
	const [row] = await db
		.select({ key: documentTypes.key })
		.from(documentTypes)
		.where(eq(documentTypes.key, key));
	return Boolean(row);
}

async function assertReferences(
	db: Db,
	{ docType, personId }: Pick<DocumentInput, "docType" | "personId">
) {
	if (!(await typeExists(db, docType))) {
		throw unknownType();
	}
	if (personId && !(await personExists(db, personId))) {
		throw unknownPerson();
	}
}

// Returns the document's id and type rule, or throws NOT_FOUND when it is
// missing or not visible to the viewer.
async function findVisibleDocument(db: Db, viewer: string, id: string) {
	const [row] = await db
		.select({ id: documents.id, replaces: documentTypes.replaces })
		.from(documents)
		.innerJoin(documentTypes, eq(documents.docType, documentTypes.key))
		.where(and(eq(documents.id, id), visibleTo(db, viewer)));
	if (!row) {
		throw documentNotFound();
	}
	return row;
}

async function findVisibleVersion(db: Db, viewer: string, versionId: string) {
	const [row] = await db
		.select({
			id: documentVersions.id,
			effectiveFrom: documentVersions.effectiveFrom,
			expiresOn: documentVersions.expiresOn,
		})
		.from(documentVersions)
		.innerJoin(documents, eq(documentVersions.documentId, documents.id))
		.where(and(eq(documentVersions.id, versionId), visibleTo(db, viewer)));
	if (!row) {
		throw versionNotFound();
	}
	return row;
}

// Document types

export async function listDocumentTypes(db: Db): Promise<DocumentType[]> {
	return await db
		.select()
		.from(documentTypes)
		.orderBy(asc(documentTypes.label), asc(documentTypes.key));
}

export async function createDocumentType(
	db: Db,
	input: DocumentTypeInput
): Promise<DocumentType> {
	if (!DOCUMENT_TYPE_KEY.test(input.key)) {
		throw new ShelfError(
			"INVALID",
			"Use lowercase letters, numbers and underscores for the key, starting with a letter"
		);
	}
	const [row] = await db
		.insert(documentTypes)
		.values(input)
		.onConflictDoNothing()
		.returning();
	if (!row) {
		throw new ShelfError("CONFLICT", "A type with that key already exists");
	}
	return row;
}

export async function updateDocumentType(
	db: Db,
	key: string,
	input: Required<Omit<DocumentTypeInput, "key">>
): Promise<DocumentType> {
	const [row] = await db
		.update(documentTypes)
		.set({
			label: input.label,
			replaces: input.replaces,
			defaultTags: input.defaultTags,
		})
		.where(eq(documentTypes.key, key))
		.returning();
	if (!row) {
		throw typeNotFound();
	}
	return row;
}

export async function deleteDocumentType(db: Db, key: string): Promise<void> {
	// Counts every document, restricted or not: the type is in use either way.
	const [usage] = await db
		.select({ n: count() })
		.from(documents)
		.where(eq(documents.docType, key));
	if (usage && usage.n > 0) {
		throw new ShelfError("CONFLICT", "This type is used by documents");
	}
	const deleted = await db
		.delete(documentTypes)
		.where(eq(documentTypes.key, key))
		.returning({ key: documentTypes.key });
	if (deleted.length === 0) {
		throw typeNotFound();
	}
}

// Documents

const versionCount = sql<number>`(
	select count(*)::int from ${documentVersions}
	where ${documentVersions.documentId} = ${documents.id}
)`;

const driveFileIds = sql<string[]>`array(
	select ${documentVersions.driveFileId} from ${documentVersions}
	where ${documentVersions.documentId} = ${documents.id}
)`;

const hasUpcoming = sql<boolean>`exists (
	select 1 from ${documentVersions}
	where ${documentVersions.documentId} = ${documents.id}
		and ${documentVersions.effectiveFrom} > current_date
)`;

function summaryQuery(db: Db, viewer: string, where?: SQL) {
	return db
		.select({
			...getTableColumns(documents),
			docTypeLabel: documentTypes.label,
			person: people.name,
			docTypeReplaces: documentTypes.replaces,
			versionCount,
			currentId: currentVersions.id,
			currentDriveFileId: currentVersions.driveFileId,
			currentEffectiveFrom: currentVersions.effectiveFrom,
			currentExpiresOn: currentVersions.expiresOn,
			daysLeft: sql<number | null>`${currentVersions.expiresOn} - current_date`,
			driveFileIds,
			hasUpcoming,
			isExpired: sql<boolean>`coalesce(${currentVersions.expiresOn} < current_date, false)`,
		})
		.from(documents)
		.innerJoin(documentTypes, eq(documents.docType, documentTypes.key))
		.leftJoin(people, eq(documents.personId, people.id))
		.leftJoin(currentVersions, eq(currentVersions.documentId, documents.id))
		.where(and(visibleTo(db, viewer), where))
		.orderBy(asc(documents.title), asc(documents.id));
}

type SummaryRow = Awaited<ReturnType<typeof summaryQuery>>[number];

function toSummary(row: SummaryRow): DocumentSummary {
	return {
		id: row.id,
		title: row.title,
		docType: row.docType,
		docTypeLabel: row.docTypeLabel,
		person: row.person,
		personId: row.personId,
		issuer: row.issuer,
		tags: row.tags,
		restricted: row.restricted,
		versionCount: Number(row.versionCount),
		current:
			row.currentId && row.currentDriveFileId
				? {
						id: row.currentId,
						driveFileId: row.currentDriveFileId,
						effectiveFrom: row.currentEffectiveFrom,
						expiresOn: row.currentExpiresOn,
					}
				: null,
		daysLeft: row.daysLeft,
		driveFileIds: row.driveFileIds,
		hasUpcoming: row.hasUpcoming,
		isExpired: Boolean(row.isExpired),
	};
}

export async function listDocuments(
	db: Db,
	viewer: string
): Promise<DocumentSummary[]> {
	const rows = await summaryQuery(db, viewer);
	return rows.map(toSummary);
}

export async function getDocument(
	db: Db,
	viewer: string,
	id: string
): Promise<DocumentDetail> {
	const [row] = await summaryQuery(db, viewer, eq(documents.id, id));
	if (!row) {
		throw documentNotFound();
	}
	const versions = await db
		.select()
		.from(documentVersions)
		.where(eq(documentVersions.documentId, id))
		.orderBy(
			sql`${documentVersions.effectiveFrom} desc nulls last`,
			desc(documentVersions.addedAt),
			desc(documentVersions.id)
		);
	const summary = toSummary(row);
	return {
		...summary,
		docTypeReplaces: row.docTypeReplaces,
		currentVersionId: summary.current?.id ?? null,
		versions: versions.map((version) => ({
			id: version.id,
			driveFileId: version.driveFileId,
			effectiveFrom: version.effectiveFrom,
			expiresOn: version.expiresOn,
			notes: version.notes,
			addedBy: version.addedBy,
			addedAt: version.addedAt.toISOString(),
		})),
	};
}

export async function createDocument(
	db: Db,
	_viewer: string,
	input: DocumentInput
): Promise<{ id: string }> {
	await assertReferences(db, input);
	const [row] = await db
		.insert(documents)
		.values({
			title: input.title,
			docType: input.docType,
			personId: input.personId ?? null,
			issuer: input.issuer ?? null,
			tags: input.tags ?? [],
		})
		.returning({ id: documents.id });
	if (!row) {
		throw new Error("Insert returned no row");
	}
	return row;
}

// Saves a document, its first file and its type, if that is new, together. A
// refused file never leaves an empty document or an unused type behind.
export async function createDocumentWithFile(
	db: Db,
	viewer: string,
	document: DocumentInput,
	version: VersionInput,
	newType?: DocumentTypeInput
): Promise<{ id: string }> {
	return await db.transaction(async (tx) => {
		if (newType) {
			await createDocumentType(tx, newType);
		}
		const { id } = await createDocument(tx, viewer, document);
		await addVersion(tx, viewer, id, version);
		return { id };
	});
}

export async function updateDocument(
	db: Db,
	viewer: string,
	id: string,
	input: Required<DocumentInput>
): Promise<void> {
	await findVisibleDocument(db, viewer, id);
	await assertReferences(db, input);
	await db
		.update(documents)
		.set({
			title: input.title,
			docType: input.docType,
			personId: input.personId,
			issuer: input.issuer,
			tags: input.tags,
		})
		.where(eq(documents.id, id));
}

export async function deleteDocument(
	db: Db,
	viewer: string,
	id: string
): Promise<void> {
	await findVisibleDocument(db, viewer, id);
	// Versions and viewers cascade.
	await db.delete(documents).where(eq(documents.id, id));
}

// Versions

async function duplicateFileError(db: Db, viewer: string, driveFileId: string) {
	const [visible] = await db
		.select({ documentId: documentVersions.documentId })
		.from(documentVersions)
		.innerJoin(documents, eq(documentVersions.documentId, documents.id))
		.where(
			and(eq(documentVersions.driveFileId, driveFileId), visibleTo(db, viewer))
		);
	return new ShelfError(
		"CONFLICT",
		"That Drive file is already in the catalog",
		{
			existingDocumentId: visible?.documentId,
		}
	);
}

export async function addVersion(
	db: Db,
	viewer: string,
	documentId: string,
	input: VersionInput
): Promise<{ id: string }> {
	const doc = await findVisibleDocument(db, viewer, documentId);
	assertDateOrder(input.effectiveFrom, input.expiresOn);

	if (!doc.replaces) {
		const [versions] = await db
			.select({ n: count() })
			.from(documentVersions)
			.where(eq(documentVersions.documentId, documentId));
		if (versions && versions.n > 0) {
			throw new ShelfError(
				"CONFLICT",
				"This type allows only one file per document"
			);
		}
	}

	// Skipping on conflict, rather than catching the error, keeps a surrounding
	// transaction usable for the lookup in duplicateFileError.
	const [row] = await db
		.insert(documentVersions)
		.values({
			documentId,
			driveFileId: input.driveFileId,
			effectiveFrom: input.effectiveFrom ?? null,
			expiresOn: input.expiresOn ?? null,
			notes: input.notes ?? null,
			addedBy: viewer,
		})
		.onConflictDoNothing({ target: documentVersions.driveFileId })
		.returning({ id: documentVersions.id });
	if (!row) {
		throw await duplicateFileError(db, viewer, input.driveFileId);
	}
	return row;
}

export async function updateVersion(
	db: Db,
	viewer: string,
	versionId: string,
	input: VersionUpdate
): Promise<void> {
	await findVisibleVersion(db, viewer, versionId);
	assertDateOrder(input.effectiveFrom, input.expiresOn);
	await db
		.update(documentVersions)
		.set({
			effectiveFrom: input.effectiveFrom,
			expiresOn: input.expiresOn,
			notes: input.notes,
		})
		.where(eq(documentVersions.id, versionId));
}

export async function deleteVersion(
	db: Db,
	viewer: string,
	versionId: string
): Promise<void> {
	await findVisibleVersion(db, viewer, versionId);
	await db.delete(documentVersions).where(eq(documentVersions.id, versionId));
}
