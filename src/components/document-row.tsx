import { Link } from "@tanstack/react-router";
import { documentStatus } from "#/lib/document-status.ts";
import { driveFileUrl } from "#/lib/drive-link.ts";
import { STATUS_TONES } from "#/lib/status-tones.ts";
import type { DocumentSummary } from "#/server/documents.server.ts";

interface DocumentRowProps {
	document: DocumentSummary;
	// The selected search result, which Enter opens. Darker than a row under
	// the mouse.
	highlighted?: boolean;
	// Off when the row already sits under the person's name.
	showPerson?: boolean;
}

export function DocumentRow({
	document,
	highlighted = false,
	showPerson = false,
}: DocumentRowProps) {
	const status = documentStatus(document);
	const person = document.person ?? "Household";

	return (
		<li
			// The highlight reaches into the page margin, so the text and buttons stay
			// aligned with the other rows.
			className={`flex items-center gap-3.5 border-t py-2.5 ${
				highlighted
					? "bg-accent-mid -mx-3.5 rounded-lg border-transparent px-3.5"
					: "border-line hover:bg-fill hover:-mx-3.5 hover:rounded-lg hover:border-transparent hover:px-3.5"
			}`}
		>
			<Link
				className="group min-w-0 flex-1"
				params={{ documentId: document.id }}
				to="/documents/$documentId"
			>
				<span className="block font-medium wrap-anywhere underline-offset-3 group-hover:underline">
					{showPerson ? `${person} · ` : ""}
					{document.title}
				</span>
				<span className={`block text-sm ${STATUS_TONES[status.tone]}`}>
					{status.label}
				</span>
			</Link>
			{document.current ? (
				<a
					aria-label={`Open ${document.title} (${person}) in Drive`}
					className="btn"
					href={driveFileUrl(document.current.driveFileId)}
					rel="noreferrer"
					target="_blank"
				>
					Open <span aria-hidden="true">&nbsp;↗</span>
				</a>
			) : null}
		</li>
	);
}
