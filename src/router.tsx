import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
	});

	return router;
}

declare module "@tanstack/react-router" {
	interface HistoryState {
		// A Drive link pasted into search, handed to the new document form. Kept
		// out of the URL so it never reaches server logs.
		driveLink?: string;
	}

	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
