import type { DocumentStatus } from "#/lib/document-status.ts";

// Text classes for each status tone.
export const STATUS_TONES: Record<DocumentStatus["tone"], string> = {
	bad: "font-medium text-bad",
	normal: "text-soft",
	warn: "font-medium text-warn",
};
