import { createFileRoute, Link } from "@tanstack/react-router";
import { documentStatus } from "#/lib/document-status.ts";
import { listDocumentsFn } from "#/server/documents.functions.ts";

export const Route = createFileRoute("/_authed/")({
	loader: () => listDocumentsFn(),
	component: Home,
});

function Home() {
	const documents = Route.useLoaderData();

	return (
		<div className="flex flex-col gap-4">
			<h1 className="text-2xl font-bold">Documents</h1>
			<p>
				<Link className="underline" to="/documents/new">
					New document
				</Link>
			</p>
			{documents.length === 0 ? (
				<p>No documents yet.</p>
			) : (
				<table className="w-full text-left">
					<thead>
						<tr>
							<th>Title</th>
							<th>Type</th>
							<th>Person</th>
							<th>Issuer</th>
							<th>Tags</th>
							<th>Status</th>
							<th>Versions</th>
						</tr>
					</thead>
					<tbody>
						{documents.map((document) => (
							<tr className="border-t" key={document.id}>
								<td>
									<Link
										className="underline"
										params={{ documentId: document.id }}
										to="/documents/$documentId"
									>
										{document.title}
									</Link>
								</td>
								<td>{document.docTypeLabel}</td>
								<td>{document.person ?? "Household"}</td>
								<td>{document.issuer ?? ""}</td>
								<td>{document.tags.join(", ")}</td>
								<td>{documentStatus(document)}</td>
								<td>{document.versionCount}</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
		</div>
	);
}
