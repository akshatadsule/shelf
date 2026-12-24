import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import * as authSchema from "#/db/auth-schema.ts";
import { EMAIL_NOT_ALLOWED } from "#/lib/auth-errors.ts";
import { isAllowedEmail } from "./allowlist.ts";
import { db } from "./db.server.ts";
import { env } from "./env.server.ts";

export const auth = betterAuth({
	baseURL: env.BETTER_AUTH_URL,
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
	// Google's default scopes are openid, email and profile. Never add Drive.
	socialProviders: {
		google: {
			clientId: env.GOOGLE_CLIENT_ID,
			clientSecret: env.GOOGLE_CLIENT_SECRET,
			// Always show the account picker, so someone who picked an account that
			// isn't allowed can choose another.
			prompt: "select_account",
		},
	},
	user: {
		// Runs on every sign-in, not just the first, and before anything is stored
		// for a new user.
		validateUserInfo: ({ user }) => {
			if (!isAllowedEmail(user.email, env.ALLOWED_EMAILS)) {
				return { error: EMAIL_NOT_ALLOWED };
			}
		},
	},
	onAPIError: { errorURL: "/login" },
	// Must stay last.
	plugins: [tanstackStartCookies()],
});
