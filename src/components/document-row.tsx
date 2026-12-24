import { Link } from "@tanstack/react-router";
import { documentStatus } from "#/lib/document-status.ts";
import { driveFileUrl } from "#/lib/drive-link.ts";
import type { DocumentSummary } from "#/server/documents.server.ts";

const TONES = {
	bad: "font-medium text-bad",
	normal: "text-soft",
	warn: "font-medium text-warn",
};

interface DocumentRowProps {
	document: DocumentSummary;
	// The top search result, which Enter opens.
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
			className={`flex items-center gap-3.5 ${
				highlighted
					? "bg-accent-soft rounded-lg px-3.5 py-3"
					: "border-line border-t py-2.5"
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
				<span className={`block text-sm ${TONES[status.tone]}`}>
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
