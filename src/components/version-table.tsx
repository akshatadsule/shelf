import type { FormEvent } from "react";
import { useState } from "react";
import { confirmAction } from "#/components/confirm-action.ts";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import type { Version } from "#/server/documents.server.ts";

export interface VersionChanges {
	effectiveFrom: string;
	expiresOn: string;
	id: string;
	notes: string;
}

interface VersionTableProps {
	currentVersionId: string | null;
	isExpired: boolean;
	onDelete: (id: string) => Promise<unknown>;
	onUpdate: (changes: VersionChanges) => Promise<unknown>;
	// Newest first, as getDocumentFn returns them.
	versions: Version[];
}

export function driveFileUrl(driveFileId: string) {
	return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`;
}

export function VersionTable({
	currentVersionId,
	isExpired,
	onDelete,
	onUpdate,
	versions,
}: VersionTableProps) {
	if (versions.length === 0) {
		return <p>No files yet.</p>;
	}
	return (
		<table className="w-full text-left">
			<thead>
				<tr>
					<th>Status</th>
					<th>Drive file</th>
					<th>Effective from</th>
					<th>Expires</th>
					<th>Notes</th>
					<th>Added by</th>
					<th>Added</th>
					<th>
						<span className="sr-only">Actions</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{versions.map((version) => (
					<VersionRow
						key={version.id}
						onDelete={onDelete}
						onUpdate={onUpdate}
						status={versionStatus(version.id, currentVersionId, isExpired)}
						version={version}
					/>
				))}
			</tbody>
		</table>
	);
}

function versionStatus(
	versionId: string,
	currentVersionId: string | null,
	isExpired: boolean
) {
	if (versionId !== currentVersionId) {
		return "";
	}
	return isExpired ? "Expired" : "Current";
}

interface VersionRowProps {
	onDelete: (id: string) => Promise<unknown>;
	onUpdate: (changes: VersionChanges) => Promise<unknown>;
	status: string;
	version: Version;
}

function VersionRow({ onDelete, onUpdate, status, version }: VersionRowProps) {
	const [editing, setEditing] = useState(false);
	const { error, pending, run } = useAction();

	async function handleSave(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const text = (name: string) => String(data.get(name) ?? "");
		const saved = await run(() =>
			onUpdate({
				id: version.id,
				effectiveFrom: text("effectiveFrom"),
				expiresOn: text("expiresOn"),
				notes: text("notes"),
			})
		);
		if (saved) {
			setEditing(false);
		}
	}

	async function handleDelete() {
		if (!confirmAction("Delete this version? The Drive file is not touched.")) {
			return;
		}
		await run(() => onDelete(version.id));
	}

	if (editing) {
		return (
			<tr className="border-t align-top">
				<td colSpan={8}>
					<form
						className="flex flex-wrap items-end gap-2"
						onSubmit={handleSave}
					>
						<label className="flex flex-col">
							Effective from
							<input
								className="border p-1"
								defaultValue={version.effectiveFrom ?? ""}
								name="effectiveFrom"
								type="date"
							/>
						</label>
						<label className="flex flex-col">
							Expires on
							<input
								className="border p-1"
								defaultValue={version.expiresOn ?? ""}
								name="expiresOn"
								type="date"
							/>
						</label>
						<label className="flex flex-col">
							Notes
							<input
								className="border p-1"
								defaultValue={version.notes ?? ""}
								name="notes"
							/>
						</label>
						<button className="border px-2" disabled={pending} type="submit">
							Save
						</button>
						<button
							className="border px-2"
							onClick={() => setEditing(false)}
							type="button"
						>
							Cancel
						</button>
					</form>
					<FormError error={error} />
				</td>
			</tr>
		);
	}

	return (
		<tr className="border-t align-top">
			<td>{status ? <strong>{status}</strong> : null}</td>
			<td>
				<code>{version.driveFileId}</code>{" "}
				<a
					className="underline"
					href={driveFileUrl(version.driveFileId)}
					rel="noreferrer"
					target="_blank"
				>
					Open in Drive
				</a>
			</td>
			<td>{version.effectiveFrom ?? "-"}</td>
			<td>{version.expiresOn ?? "-"}</td>
			<td>{version.notes ?? ""}</td>
			<td>{version.addedBy}</td>
			<td>{version.addedAt.slice(0, 10)}</td>
			<td>
				<button
					className="border px-2"
					onClick={() => setEditing(true)}
					type="button"
				>
					Edit
				</button>{" "}
				<button
					className="border px-2"
					disabled={pending}
					onClick={handleDelete}
					type="button"
				>
					Delete
				</button>
				<FormError error={error} />
			</td>
		</tr>
	);
}
