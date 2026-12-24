import type { DocumentSummary } from "#/server/documents.server.ts";
import type { Person } from "#/server/people.server.ts";

export interface DocumentGroup {
	documents: DocumentSummary[];
	id: string;
	name: string;
}

const APOSTROPHES = /['’]/gu;
const ACCENTS = /\p{Diacritic}/gu;
const SPACES = /\s+/u;

// Lowercase words without accents or apostrophes, for forgiving comparisons.
export function words(text: string): string[] {
	return text
		.normalize("NFD")
		.replace(ACCENTS, "")
		.replace(APOSTROPHES, "")
		.toLowerCase()
		.split(SPACES)
		.filter(Boolean);
}

function searchText(document: DocumentSummary): string {
	const person = words(document.person ?? "Household");
	return [
		...person,
		// So "Sam's passport" finds Sam.
		...person.map((word) => `${word}s`),
		...[
			document.title,
			document.docTypeLabel,
			document.issuer ?? "",
			...document.tags,
		].flatMap(words),
	].join(" ");
}

// Lower is better: a valid file, then an expired one, then none to open.
function usefulness({ current, isExpired }: DocumentSummary): number {
	if (!current) {
		return 2;
	}
	return isExpired ? 1 : 0;
}

// Documents that match every word of the query, best first: yours first, and
// valid files before expired or missing ones. "my" means the signed-in person, and "latest" is
// ignored because the current file is always the one shown.
export function searchDocuments(
	documents: DocumentSummary[],
	query: string,
	yourId: string | undefined
): DocumentSummary[] {
	const wanted = words(query).filter((word) => word !== "latest");
	const isYours = (document: DocumentSummary) =>
		yourId !== undefined && document.personId === yourId;

	return documents
		.filter((document) => {
			const text = searchText(document);
			return wanted.every((word) =>
				word === "my" && yourId ? isYours(document) : text.includes(word)
			);
		})
		.sort(
			(a, b) =>
				Number(isYours(b)) - Number(isYours(a)) || usefulness(a) - usefulness(b)
		);
}

export function youFirst(people: Person[]): Person[] {
	return [
		...people.filter((person) => person.isYou),
		...people.filter((person) => !person.isYou),
	];
}

// One group per person who has documents: you first, then everyone else by
// name, then the household.
export function groupByPerson(
	documents: DocumentSummary[],
	people: Person[]
): DocumentGroup[] {
	return [
		...youFirst(people).map(({ id, name }) => ({
			id,
			name,
			documents: documents.filter((document) => document.personId === id),
		})),
		{
			id: "household",
			name: "Household",
			documents: documents.filter((document) => document.personId === null),
		},
	].filter((group) => group.documents.length > 0);
}

// Splits one person's documents by their first tag, in alphabetical order, with
// untagged ones last. Only the first tag counts, so each document is listed
// once. Tags that differ only in case share a group.
export function groupByFirstTag(documents: DocumentSummary[]): DocumentGroup[] {
	const groups = new Map<string, DocumentGroup>();
	const untagged: DocumentGroup = { id: "", name: "Other", documents: [] };
	for (const document of documents) {
		const [tag] = document.tags;
		if (tag) {
			const id = tag.toLowerCase();
			const group = groups.get(id) ?? { id, name: tag, documents: [] };
			group.documents.push(document);
			groups.set(id, group);
		} else {
			untagged.documents.push(document);
		}
	}
	return [
		...[...groups.values()].sort((a, b) => a.id.localeCompare(b.id)),
		untagged,
	].filter((group) => group.documents.length > 0);
}

// The document that holds this file as its current, earlier or upcoming one.
export function findByDriveFile(
	documents: DocumentSummary[],
	driveFileId: string
): DocumentSummary | undefined {
	return documents.find((document) =>
		document.driveFileIds.includes(driveFileId)
	);
}
