import { words } from "#/lib/find-documents.ts";
import type {
	DocumentSummary,
	DocumentType,
} from "#/server/documents.server.ts";

// Chosen when the file starts a document of its own.
export const SEPARATE = "separate";

interface NewFile {
	issuer: string;
	// Null means the household; undefined means nobody is chosen yet.
	personId: string | null | undefined;
	type: DocumentType | undefined;
}

interface Matches {
	// Documents the new file could belong to.
	documents: DocumentSummary[];
	// What to preselect: a document's id, SEPARATE, or undefined when the person
	// has to decide.
	suggested: string | undefined;
}

// Finds documents a new file may be a newer version of: same person and type,
// for types where new files replace old ones. The issuer keeps passports from
// two countries apart, so it decides what to suggest.
export function findMatches(
	documents: DocumentSummary[],
	{ issuer, personId, type }: NewFile
): Matches {
	const matches =
		type?.replaces && personId !== undefined
			? documents.filter(
					(document) =>
						document.docType === type.key && document.personId === personId
				)
			: [];
	const issuerOf = (text: string | null) => words(text ?? "").join(" ");
	const wanted = issuerOf(issuer);
	const same = matches.filter(
		(document) => issuerOf(document.issuer) === wanted
	);

	let suggested: string | undefined;
	if (same.length === 1) {
		suggested = same[0]?.id;
	} else if (
		same.length === 0 &&
		wanted &&
		matches.every((document) => document.issuer)
	) {
		suggested = SEPARATE;
	}
	return { documents: matches, suggested };
}

const CAPITALIZED_WORD = /^\p{Lu}\p{Ll}/u;

// "United States" and "Passport" make "United States passport".
export function suggestTitle(issuer: string, typeLabel: string): string {
	const prefix = issuer.trim();
	if (!(prefix && typeLabel)) {
		return typeLabel;
	}
	const label = CAPITALIZED_WORD.test(typeLabel)
		? typeLabel.charAt(0).toLowerCase() + typeLabel.slice(1)
		: typeLabel;
	return `${prefix} ${label}`;
}

const DATES_AND_YEAR_RANGES =
	/\b(?:19|20)\d{2}(?:-\d{2}-\d{2}|\s*[-–/]\s*(?:19|20)\d{2})\b/gu;
const LONG_NUMBER = /\d(?:[ -]?\d){6,}/u;

// True for text that may hold an ID or account number, which Shelf must not
// store.
export function looksLikeIdNumber(text: string): boolean {
	return LONG_NUMBER.test(text.replace(DATES_AND_YEAR_RANGES, ""));
}

export function splitTags(text: string): string[] {
	return text
		.split(",")
		.map((tag) => tag.trim())
		.filter(Boolean);
}
