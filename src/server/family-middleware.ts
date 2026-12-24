import { createMiddleware } from "@tanstack/react-start";
import { authMiddleware } from "./auth-middleware.ts";

// TODO(auth): dev-only stand-in until the sign-in UI exists. `pnpm dev` treats
// every request as dev@example.com so the catalog can be built and tried out
// without signing in. Production builds (`import.meta.env.DEV` is false) use
// the real authMiddleware, which fails closed with a 401 without an allowed
// session. Once sign-in works, attach authMiddleware directly and delete this
// file.
const devUserMiddleware = createMiddleware({ type: "function" }).server(
	({ next }) => next({ context: { user: { email: "dev@example.com" } } })
);

// Attach to every server function that touches family data.
export const familyMiddleware = import.meta.env.DEV
	? devUserMiddleware
	: authMiddleware;
