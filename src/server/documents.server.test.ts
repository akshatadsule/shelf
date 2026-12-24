// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { documents, documentViewers } from "#/db/schema.ts";
import { createTestDb } from "#/test/db.ts";
import type { Db } from "./documents.server.ts";
import {
	addVersion,
	createDocument,
	createDocumentType,
	createDocumentWithFile,
	deleteDocument,
	deleteDocumentType,
	deleteVersion,
	getDocument,
	listDocuments,
	listDocumentTypes,
	updateDocument,
	updateDocumentType,
	updateVersion,
} from "./documents.server.ts";
import { ShelfError } from "./errors.ts";
import { createPerson } from "./people.server.ts";

let testDb: Awaited<ReturnType<typeof createTestDb>>;
let db: Db;

const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T/u;

const alex = "alex@example.com";
const sam = "sam@example.com";

beforeAll(async () => {
	testDb = await createTestDb();
	({ db } = testDb);
});

afterAll(async () => {
	await testDb.close();
});

// Unique per call, since every test shares one database.
function fileId() {
	return `file-${randomUUID()}`;
}

function uniqueKey() {
	return `test_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

function daysFromToday(days: number) {
	const date = new Date();
	date.setDate(date.getDate() + days);
	return date.toISOString().slice(0, 10);
}

// Resolves to what the promise rejected with, so the test can assert on it.
async function rejection(promise: Promise<unknown>): Promise<ShelfError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof ShelfError) {
			return error;
		}
		throw error;
	}
	throw new Error("Expected the promise to reject");
}

async function newDocument(title = `Test Person - Passport ${randomUUID()}`) {
	return await createDocument(db, alex, { title, docType: "passport" });
}

async function restrictedDocument(viewers: string[]) {
	const [doc] = await db
		.insert(documents)
		.values({
			title: `Test Person - Restricted ${randomUUID()}`,
			docType: "passport",
			restricted: true,
		})
		.returning({ id: documents.id });
	if (!doc) {
		throw new Error("Insert returned no row");
	}
	if (viewers.length > 0) {
		await db
			.insert(documentViewers)
			.values(viewers.map((email) => ({ documentId: doc.id, email })));
	}
	return doc;
}

describe("document types", () => {
	it("lists the seeded types sorted by label", async () => {
		const types = await listDocumentTypes(db);
		expect(types.find((type) => type.key === "passport")).toMatchObject({
			replaces: true,
		});
		const labels = types.map((type) => type.label);
		expect(labels).toEqual(
			[...labels].sort((a, b) => (a < b ? -1 : Number(a > b)))
		);
	});

	it("creates, updates and deletes a type", async () => {
		const key = uniqueKey();
		await createDocumentType(db, { key, label: "Test Type", replaces: true });
		await updateDocumentType(db, key, {
			label: "Renamed",
			replaces: false,
			defaultTags: ["school"],
		});
		expect(
			(await listDocumentTypes(db)).find((type) => type.key === key)
		).toEqual({
			key,
			label: "Renamed",
			replaces: false,
			defaultTags: ["school"],
		});

		await deleteDocumentType(db, key);
		expect((await listDocumentTypes(db)).some((type) => type.key === key)).toBe(
			false
		);
	});

	it("refuses bad keys, duplicates and missing types", async () => {
		expect(
			(
				await rejection(
					createDocumentType(db, { key: "Bad Key", label: "X", replaces: true })
				)
			).code
		).toBe("INVALID");
		expect(
			(
				await rejection(
					createDocumentType(db, {
						key: "passport",
						label: "X",
						replaces: true,
					})
				)
			).code
		).toBe("CONFLICT");
		expect(
			(
				await rejection(
					updateDocumentType(db, uniqueKey(), {
						label: "X",
						replaces: true,
						defaultTags: [],
					})
				)
			).code
		).toBe("NOT_FOUND");
		expect((await rejection(deleteDocumentType(db, uniqueKey()))).code).toBe(
			"NOT_FOUND"
		);
	});

	it("refuses to delete a type that documents use", async () => {
		const key = uniqueKey();
		await createDocumentType(db, { key, label: "In Use", replaces: true });
		await createDocument(db, alex, { title: "Test Doc", docType: key });
		const error = await rejection(deleteDocumentType(db, key));
		expect(error.code).toBe("CONFLICT");
		expect(error.message).toBe("This type is used by documents");
	});
});

describe("documents", () => {
	it("creates, reads, updates and deletes a document", async () => {
		const person = await createPerson(db, { name: "Test Person", email: null });
		const { id } = await createDocument(db, alex, {
			title: "Test Person - Passport",
			docType: "passport",
			personId: person.id,
			tags: ["travel"],
		});

		const created = await getDocument(db, alex, id);
		expect(created).toMatchObject({
			id,
			title: "Test Person - Passport",
			docType: "passport",
			docTypeLabel: expect.any(String),
			docTypeReplaces: true,
			person: "Test Person",
			personId: person.id,
			issuer: null,
			tags: ["travel"],
			restricted: false,
			versionCount: 0,
			current: null,
			currentVersionId: null,
			isExpired: false,
			versions: [],
		});
		expect((await listDocuments(db, alex)).some((doc) => doc.id === id)).toBe(
			true
		);

		await updateDocument(db, alex, id, {
			title: "Test Person - Renamed",
			docType: "passport",
			personId: null,
			issuer: "Test Issuer",
			tags: [],
		});
		expect(await getDocument(db, alex, id)).toMatchObject({
			title: "Test Person - Renamed",
			person: null,
			issuer: "Test Issuer",
			tags: [],
		});

		await addVersion(db, alex, id, { driveFileId: fileId() });
		await deleteDocument(db, alex, id);
		expect((await rejection(getDocument(db, alex, id))).code).toBe("NOT_FOUND");
	});

	it("refuses an unknown type and a missing document", async () => {
		expect(
			(
				await rejection(
					createDocument(db, alex, { title: "Test Doc", docType: uniqueKey() })
				)
			).code
		).toBe("INVALID");
		const { id } = await newDocument();
		expect(
			(
				await rejection(
					updateDocument(db, alex, id, {
						title: "Test Doc",
						docType: uniqueKey(),
						personId: null,
						issuer: null,
						tags: [],
					})
				)
			).code
		).toBe("INVALID");
		expect((await rejection(getDocument(db, alex, randomUUID()))).code).toBe(
			"NOT_FOUND"
		);
		expect((await rejection(deleteDocument(db, alex, randomUUID()))).code).toBe(
			"NOT_FOUND"
		);
	});
});

describe("createDocumentWithFile", () => {
	it("saves the document and its file together", async () => {
		const driveFileId = fileId();
		const { id } = await createDocumentWithFile(
			db,
			alex,
			{ title: "Test Doc", docType: "passport" },
			{ driveFileId, expiresOn: daysFromToday(100) }
		);
		expect(await getDocument(db, alex, id)).toMatchObject({
			versionCount: 1,
			current: { driveFileId, expiresOn: daysFromToday(100) },
		});
	});

	it("leaves no document behind when the file is refused", async () => {
		const existing = await newDocument();
		const driveFileId = fileId();
		await addVersion(db, alex, existing.id, { driveFileId });
		const title = `Test Doc ${randomUUID()}`;
		const document = { title, docType: "passport" };

		const duplicate = await rejection(
			createDocumentWithFile(db, alex, document, { driveFileId })
		);
		expect(duplicate.code).toBe("CONFLICT");
		expect(duplicate.existingDocumentId).toBe(existing.id);

		const badDates = await rejection(
			createDocumentWithFile(db, alex, document, {
				driveFileId: fileId(),
				effectiveFrom: "2030-01-02",
				expiresOn: "2030-01-01",
			})
		);
		expect(badDates.code).toBe("INVALID");

		expect(
			(await listDocuments(db, alex)).some((doc) => doc.title === title)
		).toBe(false);
	});

	it("saves a new type only when the document is saved", async () => {
		const key = uniqueKey();
		const document = { title: "Test Doc", docType: key };
		const type = { key, label: "New Type", replaces: false };
		const driveFileId = fileId();
		await addVersion(db, alex, (await newDocument()).id, { driveFileId });
		const hasType = async () =>
			(await listDocumentTypes(db)).some((saved) => saved.key === key);

		await rejection(
			createDocumentWithFile(db, alex, document, { driveFileId }, type)
		);
		expect(await hasType()).toBe(false);

		const { id } = await createDocumentWithFile(
			db,
			alex,
			document,
			{ driveFileId: fileId() },
			type
		);
		expect(await hasType()).toBe(true);
		expect(await getDocument(db, alex, id)).toMatchObject({
			docType: key,
			docTypeLabel: "New Type",
			docTypeReplaces: false,
		});
	});

	it("refuses an unknown person", async () => {
		const error = await rejection(
			createDocumentWithFile(
				db,
				alex,
				{ title: "Test Doc", docType: "passport", personId: randomUUID() },
				{ driveFileId: fileId() }
			)
		);
		expect(error.code).toBe("INVALID");
		expect(error.message).toBe("Choose an existing person");
	});
});

describe("versions", () => {
	it("adds, updates and deletes versions, newest first", async () => {
		const { id } = await newDocument();
		const older = await addVersion(db, alex, id, {
			driveFileId: fileId(),
			effectiveFrom: daysFromToday(-800),
			expiresOn: daysFromToday(-400),
		});
		const undated = await addVersion(db, alex, id, { driveFileId: fileId() });
		const newer = await addVersion(db, alex, id, {
			driveFileId: fileId(),
			effectiveFrom: daysFromToday(-30),
			notes: "Renewed",
		});

		const doc = await getDocument(db, alex, id);
		expect(doc.versions.map((version) => version.id)).toEqual([
			newer.id,
			older.id,
			undated.id,
		]);
		expect(doc.versions[0]).toMatchObject({
			notes: "Renewed",
			addedBy: alex,
			addedAt: expect.stringMatching(ISO_TIMESTAMP),
		});
		expect(doc.versionCount).toBe(3);
		expect(doc.currentVersionId).toBe(newer.id);

		await updateVersion(db, alex, older.id, {
			effectiveFrom: daysFromToday(-700),
			expiresOn: null,
			notes: "Edited",
		});
		await deleteVersion(db, alex, newer.id);
		const after = await getDocument(db, alex, id);
		expect(after.versions.map((version) => version.id)).toEqual([
			older.id,
			undated.id,
		]);
		expect(after.versions[0]).toMatchObject({
			effectiveFrom: daysFromToday(-700),
			expiresOn: null,
			notes: "Edited",
		});
		expect((await rejection(deleteVersion(db, alex, randomUUID()))).code).toBe(
			"NOT_FOUND"
		);
	});

	it("refuses an expiry before the start date", async () => {
		const { id } = await newDocument();
		expect(
			(
				await rejection(
					addVersion(db, alex, id, {
						driveFileId: fileId(),
						effectiveFrom: "2030-01-02",
						expiresOn: "2030-01-01",
					})
				)
			).code
		).toBe("INVALID");
		const version = await addVersion(db, alex, id, { driveFileId: fileId() });
		expect(
			(
				await rejection(
					updateVersion(db, alex, version.id, {
						effectiveFrom: "2030-01-02",
						expiresOn: "2030-01-01",
						notes: null,
					})
				)
			).code
		).toBe("INVALID");
	});

	it("refuses a Drive file that is already in the catalog", async () => {
		const first = await newDocument();
		const second = await newDocument();
		const driveFileId = fileId();
		await addVersion(db, alex, first.id, { driveFileId });

		const error = await rejection(
			addVersion(db, alex, second.id, { driveFileId })
		);
		expect(error.code).toBe("CONFLICT");
		expect(error.message).toBe("That Drive file is already in the catalog");
		expect(error.message).not.toContain(driveFileId);
		expect(error.existingDocumentId).toBe(first.id);
	});

	it("doesn't reveal a restricted document that has the file", async () => {
		const hidden = await restrictedDocument([sam]);
		const driveFileId = fileId();
		await addVersion(db, sam, hidden.id, { driveFileId });

		const { id } = await newDocument();
		const error = await rejection(addVersion(db, alex, id, { driveFileId }));
		expect(error.code).toBe("CONFLICT");
		expect(error.existingDocumentId).toBeUndefined();
	});

	it("allows only one file when the type doesn't replace", async () => {
		const { id } = await createDocument(db, alex, {
			title: "Test Person - Tax Return",
			docType: "tax_return",
		});
		await addVersion(db, alex, id, { driveFileId: fileId() });
		const error = await rejection(
			addVersion(db, alex, id, { driveFileId: fileId() })
		);
		expect(error.code).toBe("CONFLICT");
		expect(error.message).toBe("This type allows only one file per document");
	});
});

describe("restricted documents", () => {
	it("are hidden from people who aren't viewers", async () => {
		const doc = await restrictedDocument([sam]);

		expect(
			(await listDocuments(db, alex)).some((item) => item.id === doc.id)
		).toBe(false);
		expect((await rejection(getDocument(db, alex, doc.id))).code).toBe(
			"NOT_FOUND"
		);
		expect(
			(await rejection(addVersion(db, alex, doc.id, { driveFileId: fileId() })))
				.code
		).toBe("NOT_FOUND");
		expect(
			(
				await rejection(
					updateDocument(db, alex, doc.id, {
						title: "Test Doc",
						docType: "passport",
						personId: null,
						issuer: null,
						tags: [],
					})
				)
			).code
		).toBe("NOT_FOUND");
		expect((await rejection(deleteDocument(db, alex, doc.id))).code).toBe(
			"NOT_FOUND"
		);

		const version = await addVersion(db, sam, doc.id, {
			driveFileId: fileId(),
		});
		expect(
			(
				await rejection(
					updateVersion(db, alex, version.id, {
						effectiveFrom: null,
						expiresOn: null,
						notes: null,
					})
				)
			).code
		).toBe("NOT_FOUND");
		expect((await rejection(deleteVersion(db, alex, version.id))).code).toBe(
			"NOT_FOUND"
		);
	});

	it("are visible to listed viewers, ignoring email case", async () => {
		const doc = await restrictedDocument([sam]);
		const listed = await listDocuments(db, "Sam@Example.com");
		expect(listed.find((item) => item.id === doc.id)?.restricted).toBe(true);
		expect((await getDocument(db, sam, doc.id)).id).toBe(doc.id);
	});
});

describe("current version", () => {
	it("ignores a version that starts in the future", async () => {
		const { id } = await newDocument();
		const started = await addVersion(db, alex, id, {
			driveFileId: fileId(),
			effectiveFrom: daysFromToday(-10),
			expiresOn: daysFromToday(300),
		});
		await addVersion(db, alex, id, {
			driveFileId: fileId(),
			effectiveFrom: daysFromToday(10),
		});

		const summary = (await listDocuments(db, alex)).find(
			(doc) => doc.id === id
		);
		expect(summary).toMatchObject({
			versionCount: 2,
			current: {
				id: started.id,
				effectiveFrom: daysFromToday(-10),
				expiresOn: daysFromToday(300),
			},
			isExpired: false,
			hasUpcoming: true,
		});
		expect(summary?.daysLeft).toBeTypeOf("number");
		expect(summary?.driveFileIds).toHaveLength(2);
	});

	it("flags an expired current version", async () => {
		const { id } = await newDocument();
		const expired = await addVersion(db, alex, id, {
			driveFileId: fileId(),
			effectiveFrom: daysFromToday(-400),
			expiresOn: daysFromToday(-1),
		});

		const doc = await getDocument(db, alex, id);
		expect(doc.currentVersionId).toBe(expired.id);
		expect(doc.isExpired).toBe(true);
		expect(doc.daysLeft).toBeLessThan(0);
		expect(doc.hasUpcoming).toBe(false);
		expect(
			(await listDocuments(db, alex)).find((item) => item.id === id)?.isExpired
		).toBe(true);
	});
});
