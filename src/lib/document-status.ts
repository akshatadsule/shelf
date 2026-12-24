interface StatusInput {
	current: { expiresOn: string | null } | null;
	isExpired: boolean;
	versionCount: number;
}

// One-line status of a document's current file for lists and headers.
export function documentStatus({
	current,
	isExpired,
	versionCount,
}: StatusInput): string {
	if (isExpired) {
		return "Expired";
	}
	if (current) {
		return current.expiresOn ? `Expires ${current.expiresOn}` : "Current";
	}
	return versionCount > 0 ? "Not yet in effect" : "No file";
}
