// For a route's shouldReload. Opening a page shows what's in memory at once and
// refetches it in the background. Without this, a click on a preloaded link
// would trust the preload for the router's defaultPreloadStaleTime. Undefined
// leaves the decision to the router's stale times.
export function checkOnVisit({
	cause,
	preload,
}: {
	cause: "enter" | "preload" | "stay";
	preload: boolean;
}): true | undefined {
	return !preload && cause === "enter" ? true : undefined;
}
