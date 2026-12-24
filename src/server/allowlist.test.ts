import { describe, expect, it } from "vitest";
import { isAllowedEmail } from "./allowlist.ts";

const allowed = ["alex@example.com", "sam@example.com"];

describe("isAllowedEmail", () => {
	it("accepts listed emails, ignoring case and spaces", () => {
		expect(isAllowedEmail(" Alex@Example.com ", allowed)).toBe(true);
	});

	it("rejects unlisted, empty and missing emails", () => {
		expect(isAllowedEmail("stranger@example.com", allowed)).toBe(false);
		expect(isAllowedEmail("", allowed)).toBe(false);
		expect(isAllowedEmail(null, allowed)).toBe(false);
	});
});
