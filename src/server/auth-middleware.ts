import { createMiddleware } from "@tanstack/react-start";
import {
	getRequestHeaders,
	setResponseStatus,
} from "@tanstack/react-start/server";
import { getAllowedUser } from "./session.server.ts";

// Attach to every server function that touches family data. Route guards
// don't protect server functions, which can be called directly.
export const authMiddleware = createMiddleware({ type: "function" }).server(
	async ({ next }) => {
		const user = await getAllowedUser(getRequestHeaders());
		if (!user) {
			setResponseStatus(401);
			throw new Error("Unauthorized");
		}
		return next({ context: { user } });
	}
);
