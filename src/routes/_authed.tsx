import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
} from "@tanstack/react-router";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import { authClient } from "#/lib/auth-client.ts";
import { getCurrentUserFn } from "#/server/session.functions.ts";

// Every page under src/routes/_authed needs a signed-in family member. This
// only guards pages; server functions check access with authMiddleware.
export const Route = createFileRoute("/_authed")({
	beforeLoad: async () => {
		const user = await getCurrentUserFn();
		if (!user) {
			throw redirect({ to: "/login" });
		}
		return { user };
	},
	component: AuthedLayout,
});

function AuthedLayout() {
	const { user } = Route.useRouteContext();
	const { error, pending, run } = useAction();

	async function handleSignOut() {
		await run(async () => {
			const result = await authClient.signOut();
			if (result.error) {
				throw new Error("Sign-out failed");
			}
			// A full page load also clears family data held in memory.
			window.location.assign("/login");
		});
	}

	return (
		<>
			<nav className="flex flex-wrap gap-4 border-b pb-2">
				<Link className="font-bold" to="/">
					Shelf
				</Link>
				<Link className="underline" to="/">
					Documents
				</Link>
				<Link className="underline" to="/people">
					People
				</Link>
				<Link className="underline" to="/types">
					Types
				</Link>
				<span className="ml-auto">{user.email}</span>
				<button
					className="border px-2"
					disabled={pending}
					onClick={handleSignOut}
					type="button"
				>
					Sign out
				</button>
			</nav>
			<FormError error={error} />
			<main>
				<Outlet />
			</main>
		</>
	);
}
