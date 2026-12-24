import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

if (existsSync(".env")) {
	process.loadEnvFile(".env");
}

export default defineConfig({
	dialect: "postgresql",
	schema: "./src/db/schema.ts",
	out: "./drizzle",
	casing: "snake_case",
	dbCredentials: {
		// biome-ignore lint/style/noNonNullAssertion: drizzle-kit reports a missing URL itself.
		url: process.env.DATABASE_URL!,
	},
});
