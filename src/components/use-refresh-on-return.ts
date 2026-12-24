import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { getCurrentUserFn } from "#/server/session.functions.ts";

const AWAY_MS = 60_000;

// Refetches the open page after the tab has been hidden for a while, to pick up
// other people's changes and new expiry countdowns.
export function useRefreshOnReturn() {
	const router = useRouter();

	useEffect(() => {
		let hiddenAt: number | null = null;

		async function handleVisibilityChange() {
			if (document.visibilityState === "hidden") {
				hiddenAt = Date.now();
				return;
			}
			const away = hiddenAt === null ? 0 : Date.now() - hiddenAt;
			hiddenAt = null;
			if (away < AWAY_MS) {
				return;
			}
			try {
				// A failed refetch replaces the page, and any half-filled form, with an
				// error. After sleep the network is often not back yet, so try it first.
				await getCurrentUserFn();
			} catch {
				return;
			}
			await router.invalidate();
		}

		document.addEventListener("visibilitychange", handleVisibilityChange);
		return () =>
			document.removeEventListener("visibilitychange", handleVisibilityChange);
	}, [router]);
}
