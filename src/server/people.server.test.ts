// @vitest-environment node
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { documents, people } from "#/db/schema.ts";
import { createTestDb } from "#/test/db.ts";
import { createDocument, deleteDocument } from "./documents.server.ts";
import {
	createPerson,
	deletePerson,
	listPeople,
	updatePerson,
} from "./people.server.ts";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

const alex = "alex@example.com";

beforeAll(async () => {
	testDb = await createTestDb();
});

beforeEach(async () => {
	await testDb.db.delete(documents);
	await testDb.db.delete(people);
});

afterAll(async () => {
	await testDb.close();
});

test("lists people by name and marks the signed-in one", async () => {
	const { db } = testDb;
	await createPerson(db, { name: "sam", email: null });
	await createPerson(db, { name: " Alex ", email: "Alex@Example.com" });

	const listed = await listPeople(db, " ALEX@example.com");
	expect(listed).toMatchObject([
		{ name: "Alex", email: alex, isYou: true },
		{ name: "sam", email: null, isYou: false },
	]);
});

test("refuses a name or email that is already used, ignoring case", async () => {
	const { db } = testDb;
	await createPerson(db, { name: "Alex", email: alex });
	const sam = await createPerson(db, { name: "Sam", email: null });

	const conflict = {
		code: "CONFLICT",
		message: "Someone with that name or email already exists",
	};
	await expect(
		createPerson(db, { name: "ALEX", email: null })
	).rejects.toMatchObject(conflict);
	await expect(
		updatePerson(db, sam.id, { name: "Sam", email: "ALEX@example.com" })
	).rejects.toMatchObject(conflict);
});

test("refuses to delete a person who has documents", async () => {
	const { db } = testDb;
	const person = await createPerson(db, { name: "Alex", email: null });
	const doc = await createDocument(db, alex, {
		title: "Test Doc",
		docType: "passport",
		personId: person.id,
	});
	await expect(deletePerson(db, person.id)).rejects.toMatchObject({
		code: "CONFLICT",
	});

	await deleteDocument(db, alex, doc.id);
	await deletePerson(db, person.id);
	expect(await listPeople(db, alex)).toEqual([]);
});

test("reports a missing person", async () => {
	const { db } = testDb;
	const missing = { code: "NOT_FOUND" };
	await expect(
		updatePerson(db, randomUUID(), { name: "Sam", email: null })
	).rejects.toMatchObject(missing);
	await expect(deletePerson(db, randomUUID())).rejects.toMatchObject(missing);
});
