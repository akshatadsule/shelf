import { createMiddleware } from "@tanstack/react-start";
import {
	getRequestHeaders,
	setResponseStatus,
} from "@tanstack/react-start/server";
import { isAllowedEmail } from "./allowlist.ts";
import { auth } from "./auth.server.ts";
import { env } from "./env.server.ts";

// Attach to every server function that touches family data. Route guards
// don't protect server functions, which can be called directly.
// The allowlist is checked on every call so removing someone from
// ALLOWED_EMAILS takes effect immediately.
export const authMiddleware = createMiddleware({ type: "function" }).server(
	async ({ next }) => {
		const session = await auth.api.getSession({ headers: getRequestHeaders() });
		if (!(session && isAllowedEmail(session.user.email, env.ALLOWED_EMAILS))) {
			setResponseStatus(401);
			throw new Error("Unauthorized");
		}
		return next({ context: { user: session.user } });
	}
);
