import type { DocumentSummary } from "#/server/documents.server.ts";

// A made-up document that is valid for a long time. Override what matters.
export function sampleDocument(
	overrides: Partial<DocumentSummary> = {}
): DocumentSummary {
	const current = {
		id: "00000000-0000-4000-8000-000000000002",
		driveFileId: "fakeDriveFileId123",
		effectiveFrom: "2020-01-01",
		expiresOn: "2030-01-01",
	};
	const file = "current" in overrides ? overrides.current : current;
	return {
		id: "00000000-0000-4000-8000-000000000001",
		title: "Sample passport",
		docType: "passport",
		docTypeLabel: "Passport",
		person: null,
		personId: null,
		issuer: null,
		tags: [],
		restricted: false,
		versionCount: 1,
		current,
		driveFileIds: file ? [file.driveFileId] : [],
		daysLeft: 1000,
		hasUpcoming: false,
		isExpired: false,
		...overrides,
	};
}
