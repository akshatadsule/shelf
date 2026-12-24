import type { FormEvent } from "react";
import { useRef, useState } from "react";
import { FormError } from "#/components/form-error.tsx";
import type { FileValues } from "#/components/form-fields.tsx";
import {
	DateFields,
	DriveLinkField,
	Field,
	IdNumberWarning,
} from "#/components/form-fields.tsx";
import { useAction } from "#/components/use-action.ts";
import { parseDriveFileId } from "#/lib/drive-link.ts";
import { formatDate } from "#/lib/format-date.ts";
import type { DocumentSummary, Version } from "#/server/documents.server.ts";

interface AddFileFormProps {
	document: DocumentSummary;
	onCancel: () => void;
	onSave: (file: FileValues) => Promise<unknown>;
}

// Adds a file to a document that is already known, so it only asks for the
// link and the dates.
export function AddFileForm({ document, onCancel, onSave }: AddFileFormProps) {
	const { error, pending, run } = useAction();
	const linkInput = useRef<HTMLInputElement>(null);
	const [driveFile, setDriveFile] = useState("");
	const [effectiveFrom, setEffectiveFrom] = useState("");
	const [expiresOn, setExpiresOn] = useState("");
	const [notes, setNotes] = useState("");
	const driveFileId = parseDriveFileId(driveFile);
	const isDuplicate =
		driveFileId !== null && document.driveFileIds.includes(driveFileId);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!driveFileId || isDuplicate) {
			linkInput.current?.focus();
			return;
		}
		await run(() => onSave({ driveFile, effectiveFrom, expiresOn, notes }));
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<DriveLinkField
				existing={isDuplicate ? document : undefined}
				inputRef={linkInput}
				onChange={setDriveFile}
				value={driveFile}
			/>
			<DateFields
				currentFrom={document.current?.effectiveFrom}
				effectiveFrom={effectiveFrom}
				expiresOn={expiresOn}
				onEffectiveFrom={setEffectiveFrom}
				onExpiresOn={setExpiresOn}
			/>
			<NotesField onChange={setNotes} value={notes} />
			<IdNumberWarning texts={[notes]} />
			<FormError error={error} />
			<FormButtons onCancel={onCancel} pending={pending} />
		</form>
	);
}

interface EditFileFormProps {
	file: Version;
	onCancel: () => void;
	onRemove: () => Promise<unknown>;
	onSave: (changes: Omit<FileValues, "driveFile">) => Promise<unknown>;
}

export function EditFileForm({
	file,
	onCancel,
	onRemove,
	onSave,
}: EditFileFormProps) {
	const { error, pending, run } = useAction();
	const [effectiveFrom, setEffectiveFrom] = useState(file.effectiveFrom ?? "");
	const [expiresOn, setExpiresOn] = useState(file.expiresOn ?? "");
	const [notes, setNotes] = useState(file.notes ?? "");

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		await run(() => onSave({ effectiveFrom, expiresOn, notes }));
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<DateFields
				effectiveFrom={effectiveFrom}
				expiresOn={expiresOn}
				onEffectiveFrom={setEffectiveFrom}
				onExpiresOn={setExpiresOn}
			/>
			<NotesField onChange={setNotes} value={notes} />
			<IdNumberWarning texts={[notes]} />
			<p className="text-soft text-sm wrap-anywhere">
				Added {formatDate(file.addedAt.slice(0, 10))} by {file.addedBy}
			</p>
			<FormError error={error} />
			<FormButtons
				onCancel={onCancel}
				onRemove={() => run(onRemove)}
				pending={pending}
				removeLabel="Remove file"
			/>
		</form>
	);
}

function NotesField({
	onChange,
	value,
}: {
	onChange: (value: string) => void;
	value: string;
}) {
	return (
		<Field label="Notes" optional>
			<input
				autoComplete="off"
				className="field"
				onChange={(event) => onChange(event.target.value)}
				value={value}
			/>
		</Field>
	);
}

export function FormButtons({
	onCancel,
	onRemove,
	pending,
	removeLabel,
}: {
	onCancel: () => void;
	onRemove?: () => void;
	pending: boolean;
	removeLabel?: string;
}) {
	return (
		<div className="flex flex-wrap gap-2">
			<button className="btn btn-primary" disabled={pending} type="submit">
				{pending ? "Saving…" : "Save"}
			</button>
			<button className="btn" onClick={onCancel} type="button">
				Cancel
			</button>
			{onRemove ? (
				<button
					className="btn text-bad ml-auto"
					disabled={pending}
					onClick={onRemove}
					type="button"
				>
					{removeLabel}
				</button>
			) : null}
		</div>
	);
}
