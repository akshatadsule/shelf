import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "#/db/schema.ts";

// A fresh in-memory Postgres with every migration applied. Use it from tests
// that run in the node environment (`// @vitest-environment node`).
export async function createTestDb() {
	const client = new PGlite();
	const db = drizzle(client, { schema, casing: "snake_case" });
	await migrate(db, { migrationsFolder: "drizzle" });
	return { db, close: () => client.close() };
}
