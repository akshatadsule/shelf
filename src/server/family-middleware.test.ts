// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

// The real authMiddleware loads Better Auth and the env vars, which tests
// don't have. A stand-in is enough to see which middleware is chosen.
vi.mock("./auth-middleware.ts", () => ({
	authMiddleware: { options: { name: "authMiddleware" } },
}));

async function loadFamilyMiddleware() {
	vi.resetModules();
	const { familyMiddleware } = await import("./family-middleware.ts");
	return familyMiddleware;
}

afterEach(() => {
	vi.unstubAllEnvs();
});

describe("familyMiddleware", () => {
	it("uses a stand-in dev user in development", async () => {
		vi.stubEnv("DEV", true);
		const middleware = await loadFamilyMiddleware();
		const server = middleware.options.server as unknown as (opts: {
			next: (result: unknown) => unknown;
		}) => unknown;

		expect(server({ next: (result) => result })).toEqual({
			context: { user: { email: "dev@example.com" } },
		});
	});

	it("uses the real auth check outside development", async () => {
		vi.stubEnv("DEV", false);
		const middleware = await loadFamilyMiddleware();
		const { authMiddleware } = await import("./auth-middleware.ts");

		expect(middleware).toBe(authMiddleware);
	});
});
