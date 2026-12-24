import {
	createFileRoute,
	Link,
	Outlet,
	redirect,
} from "@tanstack/react-router";
import { AccountMenu } from "#/components/account-menu.tsx";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import { useRefreshOnReturn } from "#/components/use-refresh-on-return.ts";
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
	useRefreshOnReturn();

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
			<header className="mb-3 flex items-center gap-3 py-4">
				<Link className="mr-auto text-3xl font-bold tracking-tight" to="/">
					Shelf
				</Link>
				<Link className="btn btn-primary" to="/documents/new">
					Add document
				</Link>
				<AccountMenu
					email={user.email}
					onSignOut={handleSignOut}
					signingOut={pending}
				/>
			</header>
			<FormError error={error} />
			<main>
				<Outlet />
			</main>
		</>
	);
}
