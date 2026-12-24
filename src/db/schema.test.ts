// @vitest-environment node
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "#/test/db.ts";
import {
	currentVersions,
	documents,
	documentTypes,
	documentVersions,
} from "./schema.ts";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
	testDb = await createTestDb();
});

afterAll(async () => {
	await testDb.close();
});

function daysFromToday(days: number) {
	const date = new Date();
	date.setDate(date.getDate() + days);
	return date.toISOString().slice(0, 10);
}

describe("schema", () => {
	it("seeds document types", async () => {
		const [passport] = await testDb.db
			.select()
			.from(documentTypes)
			.where(eq(documentTypes.key, "passport"));
		expect(passport?.replaces).toBe(true);
		expect(passport?.defaultTags).toEqual(["id", "travel"]);

		const untagged = await testDb.db
			.select({ key: documentTypes.key })
			.from(documentTypes)
			.where(eq(documentTypes.defaultTags, []))
			.orderBy(documentTypes.key);
		expect(untagged.map(({ key }) => key)).toEqual(["other", "receipt"]);
	});

	it("picks the latest started version, even when expired", async () => {
		const [doc] = await testDb.db
			.insert(documents)
			.values({ title: "Test Person - Passport", docType: "passport" })
			.returning();
		if (!doc) {
			throw new Error("insert failed");
		}
		await testDb.db.insert(documentVersions).values([
			{
				documentId: doc.id,
				driveFileId: "file-old",
				effectiveFrom: daysFromToday(-800),
				expiresOn: daysFromToday(-400),
				addedBy: "tester@example.com",
			},
			{
				documentId: doc.id,
				driveFileId: "file-current",
				effectiveFrom: daysFromToday(-400),
				expiresOn: daysFromToday(-1),
				addedBy: "tester@example.com",
			},
			{
				documentId: doc.id,
				driveFileId: "file-future",
				effectiveFrom: daysFromToday(30),
				addedBy: "tester@example.com",
			},
		]);

		const rows = await testDb.db
			.select()
			.from(currentVersions)
			.where(eq(currentVersions.documentId, doc.id));
		expect(rows.map((row) => row.driveFileId)).toEqual(["file-current"]);
	});
});
