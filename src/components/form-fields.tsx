import { Link } from "@tanstack/react-router";
import type { ReactNode, RefObject } from "react";
import { looksLikeIdNumber } from "#/lib/add-document.ts";
import { parseDriveFileId } from "#/lib/drive-link.ts";
import { formatDate } from "#/lib/format-date.ts";
import type { DocumentSummary } from "#/server/documents.server.ts";

// Inputs and buttons shared by the forms.

export interface FileValues {
	driveFile: string;
	effectiveFrom: string;
	expiresOn: string;
	notes: string;
}

export function Field({
	children,
	label,
	optional = false,
}: {
	children: ReactNode;
	label: string;
	optional?: boolean;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: every caller passes the control as children.
		<label className="block min-w-0">
			<span className="mb-1.5 block font-medium">
				{label}
				{optional ? (
					<span className="text-soft font-normal"> (optional)</span>
				) : null}
			</span>
			{children}
		</label>
	);
}

export function DefaultTagsField({
	onChange,
	value,
}: {
	onChange: (value: string) => void;
	value: string;
}) {
	return (
		<div>
			<Field label="Default tags, separated by commas" optional>
				<input
					aria-describedby="default-tags-hint"
					autoComplete="off"
					className="field"
					onChange={(event) => onChange(event.target.value)}
					value={value}
				/>
			</Field>
			<p className="text-soft mt-1.5 text-sm" id="default-tags-hint">
				Filled in when you add a document of this type.
			</p>
		</div>
	);
}

export function DriveLinkField({
	existing,
	inputRef,
	onChange,
	value,
}: {
	// The document that already has this file, if any.
	existing: DocumentSummary | undefined;
	inputRef: RefObject<HTMLInputElement | null>;
	onChange: (value: string) => void;
	value: string;
}) {
	const recognized = Boolean(parseDriveFileId(value));

	return (
		<div>
			<Field label="Drive link">
				<input
					aria-describedby="link-message"
					aria-invalid={Boolean(value && (!recognized || existing))}
					autoComplete="off"
					className="field"
					onChange={(event) => onChange(event.target.value)}
					placeholder="Paste the link from Google Drive"
					ref={inputRef}
					required
					value={value}
				/>
			</Field>
			<div className="mt-1.5 text-sm" id="link-message" role="status">
				<LinkMessage existing={existing} link={value} recognized={recognized} />
			</div>
		</div>
	);
}

function LinkMessage({
	existing,
	link,
	recognized,
}: {
	existing: DocumentSummary | undefined;
	link: string;
	recognized: boolean;
}) {
	if (!link.trim()) {
		return null;
	}
	if (existing) {
		return (
			<p className="text-bad">
				This file is already in Shelf, in{" "}
				<Link
					className="underline"
					params={{ documentId: existing.id }}
					to="/documents/$documentId"
				>
					{existing.title} ({existing.person ?? "Household"})
				</Link>
			</p>
		);
	}
	return recognized ? (
		<p className="text-accent">✓ Drive file recognized</p>
	) : (
		<p className="text-bad">
			That isn’t a link to a Google Drive file. In Drive, choose Share, then
			Copy link.
		</p>
	);
}

export function DateFields({
	currentFrom = null,
	effectiveFrom,
	expiresOn,
	onEffectiveFrom,
	onExpiresOn,
}: {
	// Start date of the file a new one is being added next to. A new file then
	// needs one too, or the dated file would stay current.
	currentFrom?: string | null;
	effectiveFrom: string;
	expiresOn: string;
	onEffectiveFrom: (value: string) => void;
	onExpiresOn: (value: string) => void;
}) {
	return (
		<div>
			<div className="grid grid-cols-2 gap-4">
				<Field label="Valid from" optional={!currentFrom}>
					<input
						aria-describedby="start-message"
						className="field"
						onChange={(event) => onEffectiveFrom(event.target.value)}
						required={Boolean(currentFrom)}
						type="date"
						value={effectiveFrom}
					/>
				</Field>
				<Field label="Expires" optional>
					<input
						className="field"
						min={effectiveFrom || undefined}
						onChange={(event) => onExpiresOn(event.target.value)}
						type="date"
						value={expiresOn}
					/>
				</Field>
			</div>
			<p className="text-soft mt-1.5 text-sm empty:hidden" id="start-message">
				{currentFrom ? startMessage(currentFrom, effectiveFrom) : null}
			</p>
		</div>
	);
}

// The file with the latest start date is the current one, so say what the
// chosen date will do.
function startMessage(currentFrom: string, effectiveFrom: string) {
	if (effectiveFrom && effectiveFrom < currentFrom) {
		return `The current file starts later, on ${formatDate(currentFrom)}, so this one will go into the history.`;
	}
	// en-CA formats dates as YYYY-MM-DD.
	if (effectiveFrom > new Date().toLocaleDateString("en-CA")) {
		return `The current file stays in use until ${formatDate(effectiveFrom)}.`;
	}
	return `Shelf shows the file with the latest start date. The current one starts ${formatDate(currentFrom)}.`;
}

// Warns when any of the typed texts may hold a number Shelf must not store.
export function IdNumberWarning({ texts }: { texts: string[] }) {
	return (
		<p className="text-warn text-sm empty:hidden" role="status">
			{texts.some(looksLikeIdNumber)
				? "That looks like an ID or account number. Leave it out: it’s already in the file."
				: null}
		</p>
	);
}

export function Choice({
	checked,
	children,
	hint,
	name,
	onSelect,
}: {
	checked: boolean;
	children: ReactNode;
	hint?: string;
	name: string;
	onSelect: () => void;
}) {
	return (
		<label className="flex cursor-pointer items-start gap-2.5">
			<input
				checked={checked}
				className="accent-accent mt-1 size-4"
				name={name}
				onChange={onSelect}
				required
				type="radio"
			/>
			<span>
				{children}
				{hint ? <span className="text-soft block text-sm">{hint}</span> : null}
			</span>
		</label>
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
