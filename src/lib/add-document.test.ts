import { expect, test } from "vitest";
import {
	findMatches,
	looksLikeIdNumber,
	SEPARATE,
	suggestTitle,
} from "#/lib/add-document.ts";
import { sampleDocument } from "#/test/sample-document.ts";

const passport = {
	key: "passport",
	label: "Passport",
	replaces: true,
	defaultTags: [],
};
const mine = { personId: "alex", person: "Alex" };
const first = sampleDocument({ ...mine, id: "1", issuer: "Exampleland" });
const second = sampleDocument({ ...mine, id: "2", issuer: "Samplonia" });
const unissued = sampleDocument({ ...mine, id: "3" });

test.each([
	["same issuer, ignoring case", [first, second], " exampleland", "1"],
	["another issuer", [first, second], "Fictonia", SEPARATE],
	["no issuer typed yet", [first], "", undefined],
	["an old document without an issuer", [unissued], "Fictonia", undefined],
	["no issuer on either", [unissued], "", "3"],
	[
		"two equally good",
		[first, { ...first, id: "4" }],
		"Exampleland",
		undefined,
	],
])("suggests by issuer: %s", (_, documents, issuer, suggested) => {
	const matches = findMatches(documents, {
		issuer,
		personId: "alex",
		type: passport,
	});
	expect(matches).toEqual({ documents, suggested });
});

test("only matches the same person and types that replace", () => {
	const find = (personId: string | null | undefined, replaces = true) =>
		findMatches([first], {
			issuer: "Exampleland",
			personId,
			type: { ...passport, replaces },
		}).documents;
	expect(find("alex")).toHaveLength(1);
	expect(find("alex", false)).toEqual([]);
	expect(find(null)).toEqual([]);
	expect(find(undefined)).toEqual([]);
});

test.each([
	["Exampleland", "Passport", "Exampleland passport"],
	["", "Passport", "Passport"],
	["Exampleland", "", ""],
	["Example Corp", "W-2", "Example Corp W-2"],
])("suggests a title for %s + %s", (issuer, label, title) => {
	expect(suggestTitle(issuer, label)).toBe(title);
});

test.each([
	["X00000000", true],
	["000-00-0000", true],
	["0000 0000 0000 0000", true],
	["Tax return 2025", false],
	["Policy 2025-2026", false],
	["Renewed 2026-03-01", false],
])("ID number check: %s", (text, expected) => {
	expect(looksLikeIdNumber(text)).toBe(expected);
});
