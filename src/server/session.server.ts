import { isAllowedEmail } from "./allowlist.ts";
import { auth } from "./auth.server.ts";
import { env } from "./env.server.ts";

// The signed-in user, or null without a session or an allowed email. The
// allowlist is checked every time, so removing someone from ALLOWED_EMAILS cuts
// off the sessions they already have.
export async function getAllowedUser(headers: Headers) {
	const session = await auth.api.getSession({ headers });
	if (!(session && isAllowedEmail(session.user.email, env.ALLOWED_EMAILS))) {
		return null;
	}
	return session.user;
}
