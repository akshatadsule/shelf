import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import * as authSchema from "#/db/auth-schema.ts";
import { isAllowedEmail } from "./allowlist.ts";
import { db } from "./db.server.ts";
import { env } from "./env.server.ts";

function assertAllowed(email: string | null | undefined) {
	if (!isAllowedEmail(email, env.ALLOWED_EMAILS)) {
		throw new APIError("FORBIDDEN", { message: "This account isn't allowed." });
	}
}

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
	// Google's default scopes are openid, email and profile. Never add Drive.
	socialProviders: {
		google: {
			clientId: env.GOOGLE_CLIENT_ID,
			clientSecret: env.GOOGLE_CLIENT_SECRET,
		},
	},
	databaseHooks: {
		user: {
			create: {
				// biome-ignore lint/suspicious/useAwait: Better Auth requires hooks to return a Promise.
				before: async (user) => {
					assertAllowed(user.email);
				},
			},
		},
	},
	// Must stay last.
	plugins: [tanstackStartCookies()],
});
