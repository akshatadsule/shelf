import {
	createFileRoute,
	notFound,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { ReactNode } from "react";
import { useState } from "react";
import { BackLink } from "#/components/back-link.tsx";
import { confirmAction } from "#/components/confirm-action.ts";
import { EditDetailsForm } from "#/components/edit-details-form.tsx";
import { AddFileForm, EditFileForm } from "#/components/file-form.tsx";
import { documentStatus } from "#/lib/document-status.ts";
import { driveFileUrl } from "#/lib/drive-link.ts";
import { formatDate } from "#/lib/format-date.ts";
import { STATUS_TONES } from "#/lib/status-tones.ts";
import {
	addVersionFn,
	deleteDocumentFn,
	deleteVersionFn,
	getDocumentFn,
	listDocumentTypesFn,
	updateDocumentFn,
	updateVersionFn,
} from "#/server/documents.functions.ts";
import type { DocumentDetail, Version } from "#/server/documents.server.ts";
import { isShelfError } from "#/server/errors.ts";
import { listPeopleFn } from "#/server/people.functions.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export const Route = createFileRoute("/_authed/documents/$documentId")({
	// Not checkOnVisit: going from one document to another counts as staying on
	// this route, and must check for changes too.
	shouldReload: ({ preload }) => (preload ? undefined : true),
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
		<>
			<BackLink />
			<h1 className="mt-3 text-2xl font-semibold">Document not found</h1>
			<p className="text-soft mt-1">It may have been deleted.</p>
		</>
	);
}

function DocumentPage() {
	const { document } = Route.useLoaderData();
	// Following a link to another document starts with every form closed.
	return <DocumentView key={document.id} />;
}

function DocumentView() {
	const { document, people, types } = Route.useLoaderData();
	const router = useRouter();
	const navigate = useNavigate();
	const updateDocument = useServerFn(updateDocumentFn);
	const deleteDocument = useServerFn(deleteDocumentFn);
	const addVersion = useServerFn(addVersionFn);
	const updateVersion = useServerFn(updateVersionFn);
	const deleteVersion = useServerFn(deleteVersionFn);
	// The one open form: "add", "details" or a file's id.
	const [open, setOpen] = useState<string | null>(null);

	const { current, earlier, upcoming } = splitVersions(document);
	const canAdd = document.docTypeReplaces || document.versions.length === 0;
	const close = () => setOpen(null);
	const toggle = (form: string) => setOpen(open === form ? null : form);

	async function refresh() {
		await router.invalidate();
		close();
	}

	async function removeDocument() {
		if (
			!confirmAction(
				"Delete this document and its history from Shelf? The files in Drive are not touched."
			)
		) {
			return;
		}
		await deleteDocument({ data: { id: document.id } });
		// The list in memory still has the deleted document.
		router.clearCache();
		await navigate({ to: "/" });
	}

	const editForm = (file: Version) => (
		<EditFileForm
			file={file}
			onCancel={close}
			onRemove={async () => {
				if (
					confirmAction(
						"Remove this file from Shelf? The file in Drive is not touched."
					)
				) {
					await deleteVersion({ data: { id: file.id } });
					await refresh();
				}
			}}
			onSave={async (changes) => {
				await updateVersion({ data: { id: file.id, ...changes } });
				await refresh();
			}}
		/>
	);
	const fileList = (title: string, files: Version[]) =>
		files.length > 0 ? (
			<section className="mt-7">
				<h2 className="mb-1.5 font-semibold">{title}</h2>
				<ul>
					{files.map((file) => (
						<FileRow
							file={file}
							key={file.id}
							onEdit={() => toggle(file.id)}
							open={open === file.id}
						>
							{editForm(file)}
						</FileRow>
					))}
				</ul>
			</section>
		) : null;

	return (
		<>
			<BackLink />
			<h1 className="mt-3 text-2xl font-semibold wrap-anywhere">
				{document.title}
			</h1>
			<p className="text-soft mt-1 wrap-anywhere">
				{[document.person ?? "Household", document.issuer, ...document.tags]
					.filter(Boolean)
					.join(" · ")}
			</p>

			<CurrentFile
				document={document}
				file={current}
				onEdit={() => current && toggle(current.id)}
				open={current !== undefined && open === current.id}
			>
				{current ? editForm(current) : null}
			</CurrentFile>

			<div className="mt-4 flex flex-wrap gap-2">
				{canAdd ? (
					<button
						aria-expanded={open === "add"}
						className="btn"
						onClick={() => toggle("add")}
						type="button"
					>
						{document.versions.length > 0 ? "Add newer file" : "Add file"}
					</button>
				) : null}
				<button
					aria-expanded={open === "details"}
					className="btn"
					onClick={() => toggle("details")}
					type="button"
				>
					Edit details
				</button>
			</div>
			{open === "add" && canAdd ? (
				<div className="mt-5">
					<AddFileForm
						document={document}
						onCancel={close}
						onSave={async (file) => {
							await addVersion({ data: { documentId: document.id, ...file } });
							await refresh();
						}}
					/>
				</div>
			) : null}
			{open === "details" ? (
				<div className="mt-5">
					<EditDetailsForm
						document={document}
						onCancel={close}
						onRemove={removeDocument}
						onSave={async (details) => {
							await updateDocument({ data: { id: document.id, ...details } });
							await refresh();
						}}
						people={people}
						types={types}
					/>
				</div>
			) : null}

			{fileList("Upcoming", upcoming)}
			{fileList("Earlier files", earlier)}
		</>
	);
}

// Versions come newest first, so whatever precedes the current one hasn't
// started yet. Without a current one, none has.
function splitVersions({ currentVersionId, versions }: DocumentDetail) {
	const index = versions.findIndex(({ id }) => id === currentVersionId);
	if (index === -1) {
		return { current: undefined, earlier: [], upcoming: versions };
	}
	return {
		current: versions[index],
		earlier: versions.slice(index + 1),
		upcoming: versions.slice(0, index),
	};
}

function CurrentFile({
	children,
	document,
	file,
	onEdit,
	open,
}: {
	children: ReactNode;
	document: DocumentDetail;
	file: Version | undefined;
	onEdit: () => void;
	open: boolean;
}) {
	const status = documentStatus(document);
	const isActive = file !== undefined && status.tone !== "bad";

	return (
		<section
			aria-label="Current file"
			className="bg-fill mt-5 rounded-xl p-4.5"
		>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-3.5">
				<div className="min-w-50 flex-1">
					<p
						className={`text-lg ${status.tone === "bad" ? STATUS_TONES.bad : "font-medium"}`}
					>
						{isActive ? "Active version" : status.label}
					</p>
					{file ? (
						<p className="text-soft text-sm">
							{filePeriod(file)}
							{status.tone === "warn" ? (
								<span className={STATUS_TONES.warn}> · {status.label}</span>
							) : null}
						</p>
					) : null}
					{file?.notes ? (
						<p className="mt-1.5 text-sm wrap-anywhere">{file.notes}</p>
					) : null}
				</div>
				{file ? (
					<div className="flex flex-wrap gap-2">
						<button
							aria-expanded={open}
							aria-label="Edit dates and notes"
							className="btn"
							onClick={onEdit}
							type="button"
						>
							Edit dates
						</button>
						<a
							className="btn btn-primary"
							href={driveFileUrl(file.driveFileId)}
							rel="noreferrer"
							target="_blank"
						>
							Open in Drive <span aria-hidden="true">&nbsp;↗</span>
						</a>
					</div>
				) : null}
			</div>
			{open ? <div className="mt-5">{children}</div> : null}
		</section>
	);
}

function FileRow({
	children,
	file,
	onEdit,
	open,
}: {
	children: ReactNode;
	file: Version;
	onEdit: () => void;
	open: boolean;
}) {
	const period = filePeriod(file);

	return (
		<li className="border-line border-t py-2.5">
			<div className="flex items-center gap-2">
				<div className="min-w-0 flex-1">
					<p>{period}</p>
					{file.notes ? (
						<p className="text-soft text-sm wrap-anywhere">{file.notes}</p>
					) : null}
				</div>
				<button
					aria-expanded={open}
					aria-label={`Edit file: ${period}`}
					className="btn"
					onClick={onEdit}
					type="button"
				>
					Edit
				</button>
				<a
					aria-label={`Open file in Drive: ${period}`}
					className="btn"
					href={driveFileUrl(file.driveFileId)}
					rel="noreferrer"
					target="_blank"
				>
					Open <span aria-hidden="true">&nbsp;↗</span>
				</a>
			</div>
			{open ? <div className="mt-3 mb-2">{children}</div> : null}
		</li>
	);
}

function filePeriod({ effectiveFrom, expiresOn }: Version) {
	if (effectiveFrom && expiresOn) {
		return `${formatDate(effectiveFrom)} to ${formatDate(expiresOn)}`;
	}
	if (effectiveFrom) {
		return `From ${formatDate(effectiveFrom)}`;
	}
	return expiresOn ? `Until ${formatDate(expiresOn)}` : "No dates";
}
