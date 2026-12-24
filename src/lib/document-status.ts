import { formatDate } from "#/lib/format-date.ts";

// How many days before expiry a document starts to need renewal.
const RENEWAL_DAYS = 90;

interface StatusInput {
	current: { expiresOn: string | null } | null;
	// Whole days until the current file expires; negative once it has. Comes
	// from the server so every device agrees on what "today" is.
	daysLeft: number | null;
	// True when a newer file is registered but hasn't started yet.
	hasUpcoming: boolean;
	versionCount: number;
}

export interface DocumentStatus {
	label: string;
	tone: "bad" | "normal" | "warn";
}

// Expired or about to, with no newer file already waiting to take over.
export function needsRenewal({ daysLeft, hasUpcoming }: StatusInput): boolean {
	return daysLeft !== null && daysLeft <= RENEWAL_DAYS && !hasUpcoming;
}

// One-line status of a document's current file for lists and headers.
export function documentStatus(document: StatusInput): DocumentStatus {
	const { current, daysLeft, versionCount } = document;
	if (!current) {
		return {
			label: versionCount > 0 ? "Not yet in effect" : "No file",
			tone: "normal",
		};
	}
	if (current.expiresOn === null || daysLeft === null) {
		return { label: "No expiry date", tone: "normal" };
	}
	if (daysLeft < 0) {
		return { label: `Expired ${formatDate(current.expiresOn)}`, tone: "bad" };
	}
	if (needsRenewal(document)) {
		return { label: expiresIn(daysLeft), tone: "warn" };
	}
	return {
		label: `Valid until ${formatDate(current.expiresOn)}`,
		tone: "normal",
	};
}

function expiresIn(days: number) {
	if (days === 0) {
		return "Expires today";
	}
	return days === 1 ? "Expires tomorrow" : `Expires in ${days} days`;
}
