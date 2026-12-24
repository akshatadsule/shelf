import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

// Renders a component inside a throwaway router so Link and router hooks work.
// Rendering is async: query with findBy*.
export function renderWithRouter(ui: ReactNode) {
	const rootRoute = createRootRoute({ component: () => ui });
	const router = createRouter({
		routeTree: rootRoute,
		history: createMemoryHistory({ initialEntries: ["/"] }),
	});
	return { ...render(<RouterProvider router={router} />), router };
}
