import { expect, test } from "vitest";
import {
	DOCUMENT_TYPE_KEY,
	hasLabel,
	newTypeKey,
} from "#/lib/document-types.ts";

test.each([
	["Auto insurance", "auto_insurance"],
	["  Driver’s license ", "driver_s_license"],
	["Résumé", "resume"],
	["2025 form", "type_2025_form"],
	["पासपोर्ट", "type"],
])("makes a valid key from %s", (label, key) => {
	expect(newTypeKey(label, [])).toBe(key);
	expect(key).toMatch(DOCUMENT_TYPE_KEY);
});

test("skips keys that are taken", () => {
	const types = [
		{ key: "passport", label: "Old passport" },
		{ key: "passport_2", label: "Other passport" },
	];
	expect(newTypeKey("Passport", types)).toBe("passport_3");
});

test("compares labels without case or outer spaces", () => {
	const types = [{ key: "visa", label: "Visa" }];
	expect(hasLabel(types, " visa ")).toBe(true);
	expect(hasLabel(types, "Visas")).toBe(false);
});
