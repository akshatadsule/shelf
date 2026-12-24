import { Link } from "@tanstack/react-router";
import type { FormEvent, ReactNode } from "react";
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
import {
	findMatches,
	SEPARATE,
	splitTags,
	suggestTitle,
} from "#/lib/add-document.ts";
import { parseDriveFileId } from "#/lib/drive-link.ts";
import { findByDriveFile, youFirst } from "#/lib/find-documents.ts";
import type {
	DocumentSummary,
	DocumentType,
} from "#/server/documents.server.ts";
import type { Person } from "#/server/people.server.ts";

export interface NewDocumentValues {
	docType: string;
	issuer: string;
	personId: string;
	tags: string[];
	title: string;
	version: FileValues;
}

interface AddDocumentFormProps {
	documents: DocumentSummary[];
	driveLink: string;
	onAddVersion: (
		version: FileValues & { documentId: string }
	) => Promise<unknown>;
	onCreate: (document: NewDocumentValues) => Promise<unknown>;
	people: Person[];
	types: DocumentType[];
}

const HOUSEHOLD = "household";

export function AddDocumentForm({
	documents,
	driveLink,
	onAddVersion,
	onCreate,
	people,
	types,
}: AddDocumentFormProps) {
	const { error, pending, run } = useAction();
	const linkInput = useRef<HTMLInputElement>(null);
	const [link, setLink] = useState(driveLink);
	const [who, setWho] = useState<string>();
	const [docType, setDocType] = useState("");
	const [issuer, setIssuer] = useState("");
	const [effectiveFrom, setEffectiveFrom] = useState("");
	const [expiresOn, setExpiresOn] = useState("");
	const [tags, setTags] = useState("");
	const [notes, setNotes] = useState("");
	// Null until someone types a name; until then it follows the type.
	const [ownTitle, setOwnTitle] = useState<string | null>(null);
	// Null until someone picks; until then the suggestion applies.
	const [ownTarget, setOwnTarget] = useState<string | null>(null);

	const driveFileId = parseDriveFileId(link);
	const existing = driveFileId
		? findByDriveFile(documents, driveFileId)
		: undefined;
	const type = types.find(({ key }) => key === docType);
	const matches = findMatches(documents, {
		issuer,
		personId: who === HOUSEHOLD ? null : who,
		type,
	});
	const target = ownTarget ?? matches.suggested;
	const replaced = matches.documents.find(({ id }) => id === target);
	const title = ownTitle ?? suggestTitle(issuer, type?.label ?? "");
	const currentFrom = replaced?.current?.effectiveFrom ?? null;
	const issuers = [
		...new Set(documents.flatMap((document) => document.issuer ?? [])),
	].sort();

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!driveFileId || existing) {
			linkInput.current?.focus();
			return;
		}
		const version = { driveFile: link, effectiveFrom, expiresOn, notes };
		await run(() =>
			replaced
				? onAddVersion({ documentId: replaced.id, ...version })
				: onCreate({
						title,
						docType,
						personId: !who || who === HOUSEHOLD ? "" : who,
						issuer,
						tags: splitTags(tags),
						version,
					})
		);
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<DriveLinkField
				existing={existing}
				inputRef={linkInput}
				onChange={setLink}
				value={link}
			/>

			<fieldset>
				<legend className="mb-1.5 font-medium">Who is it for?</legend>
				<div className="flex flex-wrap gap-2">
					{[...youFirst(people), { id: HOUSEHOLD, name: "Household" }].map(
						({ id, name }) => (
							<label
								className="chip has-checked:border-ink has-checked:bg-ink has-focus-visible:outline-accent has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
								key={id}
							>
								<input
									checked={who === id}
									className="sr-only"
									name="who"
									onChange={() => {
										setWho(id);
										setOwnTarget(null);
									}}
									required
									type="radio"
									value={id}
								/>
								{name}
							</label>
						)
					)}
				</div>
				<p className="text-soft mt-1.5 text-sm">
					Someone missing?{" "}
					<Link className="underline" to="/people">
						Add them in People
					</Link>
				</p>
			</fieldset>

			<div className="grid gap-4 sm:grid-cols-2">
				<Field label="What is it?">
					<select
						className="field"
						onChange={(event) => {
							setDocType(event.target.value);
							setOwnTarget(null);
						}}
						required
						value={docType}
					>
						<option disabled value="">
							Choose a type
						</option>
						{types.map(({ key, label }) => (
							<option key={key} value={key}>
								{label}
							</option>
						))}
					</select>
				</Field>
				<Field label="Issued by" optional>
					<input
						autoComplete="off"
						className="field"
						list="issuers"
						onChange={(event) => {
							setIssuer(event.target.value);
							setOwnTarget(null);
						}}
						value={issuer}
					/>
				</Field>
				<datalist id="issuers">
					{issuers.map((name) => (
						<option key={name} value={name} />
					))}
				</datalist>
			</div>

			{matches.documents.length > 0 ? (
				<MatchChoice
					documents={matches.documents}
					onChange={setOwnTarget}
					target={target}
				/>
			) : null}

			<DateFields
				currentFrom={currentFrom}
				effectiveFrom={effectiveFrom}
				expiresOn={expiresOn}
				onEffectiveFrom={setEffectiveFrom}
				onExpiresOn={setExpiresOn}
			/>

			{replaced ? null : (
				<Field label="Name">
					<input
						autoComplete="off"
						className="field"
						onChange={(event) => setOwnTitle(event.target.value)}
						required
						value={title}
					/>
				</Field>
			)}

			<details>
				<summary className="text-soft cursor-pointer">
					{replaced ? "Add notes" : "Add tags or notes"}
				</summary>
				<div className="mt-3 flex flex-col gap-4">
					{replaced ? null : (
						<Field label="Tags, separated by commas">
							<input
								autoComplete="off"
								className="field"
								onChange={(event) => setTags(event.target.value)}
								value={tags}
							/>
						</Field>
					)}
					<Field label="Notes">
						<input
							autoComplete="off"
							className="field"
							onChange={(event) => setNotes(event.target.value)}
							value={notes}
						/>
					</Field>
				</div>
			</details>

			<IdNumberWarning
				texts={[issuer, notes, ...(replaced ? [] : [title, tags])]}
			/>
			<FormError error={error} />
			<div>
				<button className="btn btn-primary" disabled={pending} type="submit">
					{pending ? "Saving…" : "Save"}
				</button>
			</div>
		</form>
	);
}

function MatchChoice({
	documents,
	onChange,
	target,
}: {
	documents: DocumentSummary[];
	onChange: (target: string) => void;
	target: string | undefined;
}) {
	const [first] = documents;
	const owner = first?.person ?? "The household";
	const only = documents.length === 1 ? first : undefined;

	return (
		<fieldset className="bg-accent-soft rounded-lg px-4 py-3.5">
			<legend className="float-left mb-2.5 w-full font-medium">
				{owner} already has{" "}
				{only
					? `“${only.title}”`
					: `${documents.length} documents of this type`}
			</legend>
			<div className="clear-both flex flex-col gap-2.5">
				{documents.map((document) => (
					<Choice
						checked={target === document.id}
						hint={
							document.versionCount > 0
								? "The old file stays in its history."
								: "It has no file yet."
						}
						key={document.id}
						onSelect={() => onChange(document.id)}
					>
						{only
							? "This is the newer one"
							: `This is the newer ${document.title}`}
					</Choice>
				))}
				<Choice
					checked={target === SEPARATE}
					onSelect={() => onChange(SEPARATE)}
				>
					Keep it as a separate document
				</Choice>
			</div>
		</fieldset>
	);
}

function Choice({
	checked,
	children,
	hint,
	onSelect,
}: {
	checked: boolean;
	children: ReactNode;
	hint?: string;
	onSelect: () => void;
}) {
	return (
		<label className="flex cursor-pointer items-start gap-2.5">
			<input
				checked={checked}
				className="accent-accent mt-1 size-4"
				name="target"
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
