// Turns a pasted Google Drive link (or a bare file ID) into the file ID.
// Pure string parsing: this never calls Google.

const FILE_ID = /^[A-Za-z0-9_-]{10,}$/u;
const PATH_ID =
	/^\/(?:file|document|spreadsheets|presentation)\/d\/(?<id>[^/]+)/u;
const ACCOUNT_PREFIX = /^\/u\/\d+(?=\/)/u;
const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);
const QUERY_ID_PATHS = new Set(["/open", "/uc"]);

function asFileId(value: string | null | undefined): string | null {
	return value && FILE_ID.test(value) ? value : null;
}

export function driveFileUrl(driveFileId: string): string {
	return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`;
}

export function parseDriveFileId(input: string): string | null {
	const value = input.trim();
	if (FILE_ID.test(value)) {
		return value;
	}

	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return null;
	}
	if (url.protocol !== "https:" || !DRIVE_HOSTS.has(url.hostname)) {
		return null;
	}

	// Drive adds a /u/<n>/ prefix for people signed in to several accounts.
	const path = url.pathname.replace(ACCOUNT_PREFIX, "");
	const fromPath = PATH_ID.exec(path);
	if (fromPath) {
		return asFileId(fromPath.groups?.id);
	}
	if (QUERY_ID_PATHS.has(path)) {
		return asFileId(url.searchParams.get("id"));
	}
	return null;
}
