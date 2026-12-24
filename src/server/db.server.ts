import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "#/db/schema.ts";
import { env } from "./env.server.ts";

export const db = drizzle(env.DATABASE_URL, { schema, casing: "snake_case" });
