import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAllowedUser } from "./session.server.ts";

// For route guards. Has no authMiddleware because it must answer signed-out
// visitors too; it only ever returns the caller's own details.
export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(
	async () => {
		const user = await getAllowedUser(getRequestHeaders());
		return user ? { email: user.email } : null;
	}
);
