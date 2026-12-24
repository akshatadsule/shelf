// @vitest-environment node
import { afterAll, beforeEach, expect, it as test, vi } from "vitest";
import { session, user } from "#/db/auth-schema.ts";
import { createTestDb } from "#/test/db.ts";

const ORIGIN = "http://localhost:3000";
const NOT_ALLOWED_URL = /^\/login\?error=email_not_allowed/u;

const mocks = vi.hoisted(() => ({
	env: {
		BETTER_AUTH_SECRET: "made-up-secret-for-tests-only-0123456789",
		BETTER_AUTH_URL: "http://localhost:3000",
		GOOGLE_CLIENT_ID: "test-client-id",
		GOOGLE_CLIENT_SECRET: "test-client-secret",
		ALLOWED_EMAILS: [] as string[],
	},
}));

const testDb = await createTestDb();

vi.mock("./env.server.ts", () => ({ env: mocks.env }));
vi.mock("./db.server.ts", () => ({ db: testDb.db }));

const { auth } = await import("./auth.server.ts");
const { getAllowedUser } = await import("./session.server.ts");

beforeEach(async () => {
	mocks.env.ALLOWED_EMAILS = ["alex@example.com"];
	await testDb.db.delete(user);
});

afterAll(async () => {
	vi.unstubAllGlobals();
	await testDb.close();
});

function cookiesFrom(response: Response) {
	return response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; ");
}

// Goes through the real sign-in and callback endpoints. Only Google's token
// endpoint is faked.
async function signInWithGoogle(email: string) {
	const start = await auth.handler(
		new Request(`${ORIGIN}/api/auth/sign-in/social`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: ORIGIN },
			body: JSON.stringify({
				provider: "google",
				callbackURL: "/",
				errorCallbackURL: "/login",
			}),
		})
	);
	const { url } = (await start.json()) as { url: string };
	const state = new URL(url).searchParams.get("state") ?? "";

	const encode = (value: object) =>
		Buffer.from(JSON.stringify(value)).toString("base64url");
	const claims = {
		iss: "https://accounts.google.com",
		aud: mocks.env.GOOGLE_CLIENT_ID,
		sub: `google-${email}`,
		email,
		email_verified: true,
		name: "Test Person",
	};
	vi.stubGlobal(
		"fetch",
		vi.fn(async () =>
			Response.json({
				access_token: "fake-access-token",
				token_type: "Bearer",
				expires_in: 3600,
				id_token: `${encode({ alg: "RS256" })}.${encode(claims)}.fake`,
			})
		)
	);

	const response = await auth.handler(
		new Request(
			`${ORIGIN}/api/auth/callback/google?code=fake-code&state=${encodeURIComponent(state)}`,
			{ headers: { cookie: cookiesFrom(start) } }
		)
	);
	return {
		location: response.headers.get("location"),
		headers: new Headers({ cookie: cookiesFrom(response) }),
	};
}

test("signs in an allowed email", async () => {
	const { location, headers } = await signInWithGoogle("alex@example.com");

	expect(location).toBe("/");
	expect(await getAllowedUser(headers)).toMatchObject({
		email: "alex@example.com",
	});
});

test("refuses an email that isn't allowed and stores nothing", async () => {
	const { location, headers } = await signInWithGoogle("stranger@example.com");

	expect(location).toMatch(NOT_ALLOWED_URL);
	expect(await getAllowedUser(headers)).toBeNull();
	expect(await testDb.db.select().from(user)).toEqual([]);
	expect(await testDb.db.select().from(session)).toEqual([]);
});

test("cuts off someone removed from the allowlist", async () => {
	const { headers } = await signInWithGoogle("alex@example.com");
	mocks.env.ALLOWED_EMAILS = ["sam@example.com"];

	expect(await getAllowedUser(headers)).toBeNull();
	const again = await signInWithGoogle("alex@example.com");
	expect(again.location).toMatch(NOT_ALLOWED_URL);
});

test("returns null without a session", async () => {
	expect(await getAllowedUser(new Headers())).toBeNull();
});
