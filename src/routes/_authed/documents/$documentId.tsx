import {
	createFileRoute,
	Link,
	notFound,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { AddVersionForm } from "#/components/add-version-form.tsx";
import { confirmAction } from "#/components/confirm-action.ts";
import {
	DocumentFields,
	readDocumentFields,
} from "#/components/document-fields.tsx";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import { VersionTable } from "#/components/version-table.tsx";
import { documentStatus } from "#/lib/document-status.ts";
import {
	addVersionFn,
	deleteDocumentFn,
	deleteVersionFn,
	getDocumentFn,
	listDocumentTypesFn,
	updateDocumentFn,
	updateVersionFn,
} from "#/server/documents.functions.ts";
import { isShelfError } from "#/server/errors.ts";
import { listPeopleFn } from "#/server/people.functions.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export const Route = createFileRoute("/_authed/documents/$documentId")({
	loader: async ({ params: { documentId } }) => {
		if (!UUID.test(documentId)) {
			throw notFound();
		}
		try {
			const [document, people, types] = await Promise.all([
				getDocumentFn({ data: { id: documentId } }),
				listPeopleFn(),
				listDocumentTypesFn(),
			]);
			return { document, people, types };
		} catch (error) {
			if (isShelfError(error) && error.code === "NOT_FOUND") {
				throw notFound();
			}
			throw error;
		}
	},
	component: DocumentPage,
	notFoundComponent: DocumentNotFound,
});

function DocumentNotFound() {
	return (
		<div className="flex flex-col gap-4">
			<h1 className="text-2xl font-bold">Document not found</h1>
			<p>
				<Link className="underline" to="/">
					Back to documents
				</Link>
			</p>
		</div>
	);
}

function DocumentPage() {
	const { document, people, types } = Route.useLoaderData();
	const router = useRouter();
	const navigate = useNavigate();
	const updateDocument = useServerFn(updateDocumentFn);
	const deleteDocument = useServerFn(deleteDocumentFn);
	const addVersion = useServerFn(addVersionFn);
	const updateVersion = useServerFn(updateVersionFn);
	const deleteVersion = useServerFn(deleteVersionFn);
	const edit = useAction();
	const remove = useAction();

	async function handleSave(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const fields = readDocumentFields(event.currentTarget);
		await edit.run(async () => {
			await updateDocument({ data: { id: document.id, ...fields } });
			await router.invalidate();
		});
	}

	async function handleDelete() {
		if (
			!confirmAction(
				"Delete this document and its versions? The Drive files are not touched."
			)
		) {
			return;
		}
		await remove.run(async () => {
			await deleteDocument({ data: { id: document.id } });
			await navigate({ to: "/" });
		});
	}

	return (
		<div className="flex flex-col gap-6">
			<section className="flex flex-col gap-1">
				<h1 className="text-2xl font-bold">{document.title}</h1>
				<p>
					Type: {document.docTypeLabel} (
					{document.docTypeReplaces
						? "new files replace older ones"
						: "one file per document"}
					)
				</p>
				<p>Person: {document.person ?? "Household"}</p>
				{document.issuer ? <p>Issuer: {document.issuer}</p> : null}
				{document.tags.length > 0 ? (
					<p>Tags: {document.tags.join(", ")}</p>
				) : null}
				<p>Status: {documentStatus(document).label}</p>
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="text-xl font-bold">Files</h2>
				<div className="relative overflow-x-auto">
					<VersionTable
						currentVersionId={document.currentVersionId}
						isExpired={document.isExpired}
						onDelete={async (id) => {
							await deleteVersion({ data: { id } });
							await router.invalidate();
						}}
						onUpdate={async (changes) => {
							await updateVersion({ data: changes });
							await router.invalidate();
						}}
						versions={document.versions}
					/>
				</div>
				<h3 className="font-bold">Add version</h3>
				<AddVersionForm
					blocked={!document.docTypeReplaces && document.versions.length > 0}
					onAdd={async (version) => {
						await addVersion({ data: { documentId: document.id, ...version } });
						await router.invalidate();
					}}
				/>
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="text-xl font-bold">Edit details</h2>
				<form
					className="flex max-w-md flex-col gap-2"
					key={document.id}
					onSubmit={handleSave}
				>
					<DocumentFields defaults={document} people={people} types={types} />
					<div>
						<button
							className="border px-2"
							disabled={edit.pending}
							type="submit"
						>
							Save
						</button>
					</div>
					<FormError error={edit.error} />
				</form>
			</section>

			<section className="flex flex-col gap-2">
				<h2 className="text-xl font-bold">Delete</h2>
				<div>
					<button
						className="border border-red-700 px-2 text-red-700"
						disabled={remove.pending}
						onClick={handleDelete}
						type="button"
					>
						Delete document
					</button>
				</div>
				<FormError error={remove.error} />
			</section>
		</div>
	);
}
