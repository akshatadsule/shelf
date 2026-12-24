import { expect, test } from "vitest";
import { documentStatus, needsRenewal } from "#/lib/document-status.ts";
import { sampleDocument } from "#/test/sample-document.ts";

test.each([
	[-1, "Expired Jan 1, 2030", "bad"],
	[0, "Expires today", "warn"],
	[1, "Expires tomorrow", "warn"],
	[90, "Expires in 90 days", "warn"],
	[91, "Valid until Jan 1, 2030", "normal"],
])("%i days left", (daysLeft, label, tone) => {
	const document = sampleDocument({ daysLeft });
	expect(documentStatus(document)).toEqual({ label, tone });
	expect(needsRenewal(document)).toBe(tone !== "normal");
});

test("a newer file waiting means no renewal, but expired still shows", () => {
	const soon = sampleDocument({ daysLeft: 5, hasUpcoming: true });
	expect(needsRenewal(soon)).toBe(false);
	expect(documentStatus(soon).tone).toBe("normal");

	const expired = sampleDocument({ daysLeft: -5, hasUpcoming: true });
	expect(needsRenewal(expired)).toBe(false);
	expect(documentStatus(expired).tone).toBe("bad");
});

test("documents without a current file or expiry", () => {
	const none = { current: null, daysLeft: null };
	expect(
		documentStatus(sampleDocument({ ...none, versionCount: 0 })).label
	).toBe("No file");
	expect(documentStatus(sampleDocument(none)).label).toBe("Not yet in effect");
	const undated = { ...sampleDocument().current, expiresOn: null };
	expect(
		documentStatus({ ...sampleDocument(), current: undated, daysLeft: null })
			.label
	).toBe("No expiry date");
});
