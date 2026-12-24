import { asc, count, eq, sql } from "drizzle-orm";
import { documents, people } from "#/db/schema.ts";
import type { Db } from "./documents.server.ts";
import { ShelfError } from "./errors.ts";

export interface Person {
	email: string | null;
	id: string;
	// True for the person whose email matches the signed-in user.
	isYou: boolean;
	name: string;
}

export interface PersonInput {
	email: string | null;
	name: string;
}

const personNotFound = () => new ShelfError("NOT_FOUND", "Person not found");

function normalizeEmail(email: string) {
	return email.trim().toLowerCase();
}

function isUniqueViolation(error: unknown): boolean {
	let current: unknown = error;
	while (current instanceof Error) {
		if ((current as { code?: unknown }).code === "23505") {
			return true;
		}
		current = current.cause;
	}
	return false;
}

function toRow({ email, name }: PersonInput) {
	return {
		name: name.trim(),
		email: email ? normalizeEmail(email) : null,
	};
}

// The database error quotes the conflicting name or email, so it is dropped
// here rather than passed on as the cause.
async function refuseDuplicates<T>(write: () => Promise<T>): Promise<T> {
	const result = await write().catch((error: unknown) => {
		if (isUniqueViolation(error)) {
			return null;
		}
		throw error;
	});
	if (result === null) {
		throw new ShelfError(
			"CONFLICT",
			"Someone with that name or email already exists"
		);
	}
	return result;
}

export async function listPeople(db: Db, viewer: string): Promise<Person[]> {
	const rows = await db
		.select()
		.from(people)
		.orderBy(asc(sql`lower(${people.name})`));
	const you = normalizeEmail(viewer);
	return rows.map((row) => ({ ...row, isYou: row.email === you }));
}

export async function personExists(db: Db, id: string): Promise<boolean> {
	const [row] = await db
		.select({ id: people.id })
		.from(people)
		.where(eq(people.id, id));
	return Boolean(row);
}

export async function createPerson(
	db: Db,
	input: PersonInput
): Promise<{ id: string }> {
	const [row] = await refuseDuplicates(() =>
		db
			.insert(people)
			.values(toRow(input))
			.returning({ id: people.id })
			.execute()
	);
	if (!row) {
		throw new Error("Insert returned no row");
	}
	return row;
}

export async function updatePerson(
	db: Db,
	id: string,
	input: PersonInput
): Promise<void> {
	const updated = await refuseDuplicates(() =>
		db
			.update(people)
			.set(toRow(input))
			.where(eq(people.id, id))
			.returning({ id: people.id })
			.execute()
	);
	if (updated.length === 0) {
		throw personNotFound();
	}
}

export async function deletePerson(db: Db, id: string): Promise<void> {
	// Counts every document, restricted or not: the person is in use either way.
	const [usage] = await db
		.select({ n: count() })
		.from(documents)
		.where(eq(documents.personId, id));
	if (usage && usage.n > 0) {
		throw new ShelfError("CONFLICT", "This person still has documents");
	}
	const deleted = await db
		.delete(people)
		.where(eq(people.id, id))
		.returning({ id: people.id });
	if (deleted.length === 0) {
		throw personNotFound();
	}
}
