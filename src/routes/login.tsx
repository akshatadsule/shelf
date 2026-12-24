import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import { authClient } from "#/lib/auth-client.ts";
import { EMAIL_NOT_ALLOWED } from "#/lib/auth-errors.ts";
import { getCurrentUserFn } from "#/server/session.functions.ts";

export const Route = createFileRoute("/login")({
	// Better Auth redirects here with an error code when sign-in fails.
	validateSearch: z.object({ error: z.string().optional().catch(undefined) }),
	beforeLoad: async () => {
		if (await getCurrentUserFn()) {
			throw redirect({ to: "/" });
		}
	},
	component: LoginPage,
});

function LoginPage() {
	const { error: errorCode } = Route.useSearch();
	const { error, pending, run } = useAction();

	async function handleSignIn() {
		await run(async () => {
			// On success this sends the browser to Google.
			const result = await authClient.signIn.social({
				provider: "google",
				callbackURL: "/",
				errorCallbackURL: "/login",
			});
			if (result.error) {
				throw new Error("Sign-in failed");
			}
		});
	}

	return (
		<main className="flex flex-col items-start gap-4 pt-12">
			<h1 className="text-2xl font-semibold">Shelf</h1>
			{errorCode ? (
				<p className="text-red-700" role="alert">
					{errorCode === EMAIL_NOT_ALLOWED
						? "This Google account isn't on the approved list."
						: "Sign-in failed. Try again."}
				</p>
			) : null}
			<button
				className="btn btn-primary"
				disabled={pending}
				onClick={handleSignIn}
				type="button"
			>
				Sign in with Google
			</button>
			<FormError error={error} />
		</main>
	);
}
