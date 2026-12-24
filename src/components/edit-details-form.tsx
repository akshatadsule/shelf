import type { FormEvent } from "react";
import { useState } from "react";
import { FormButtons } from "#/components/file-form.tsx";
import { FormError } from "#/components/form-error.tsx";
import { Field, IdNumberWarning } from "#/components/form-fields.tsx";
import { useAction } from "#/components/use-action.ts";
import { splitTags } from "#/lib/add-document.ts";
import type {
	DocumentSummary,
	DocumentType,
} from "#/server/documents.server.ts";
import type { Person } from "#/server/people.server.ts";

export interface DocumentDetailValues {
	docType: string;
	issuer: string;
	personId: string;
	tags: string[];
	title: string;
}

interface EditDetailsFormProps {
	document: DocumentSummary;
	onCancel: () => void;
	onRemove: () => Promise<unknown>;
	onSave: (details: DocumentDetailValues) => Promise<unknown>;
	people: Person[];
	types: DocumentType[];
}

export function EditDetailsForm({
	document,
	onCancel,
	onRemove,
	onSave,
	people,
	types,
}: EditDetailsFormProps) {
	const { error, pending, run } = useAction();
	const [title, setTitle] = useState(document.title);
	const [personId, setPersonId] = useState(document.personId ?? "");
	const [docType, setDocType] = useState(document.docType);
	const [issuer, setIssuer] = useState(document.issuer ?? "");
	const [tags, setTags] = useState(document.tags.join(", "));

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		await run(() =>
			onSave({ title, docType, personId, issuer, tags: splitTags(tags) })
		);
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<Field label="Name">
				<input
					autoComplete="off"
					className="field"
					onChange={(event) => setTitle(event.target.value)}
					required
					value={title}
				/>
			</Field>
			<div className="grid gap-4 sm:grid-cols-2">
				<Field label="Who is it for?">
					<select
						className="field"
						onChange={(event) => setPersonId(event.target.value)}
						value={personId}
					>
						{people.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
						<option value="">Household</option>
					</select>
				</Field>
				<Field label="What is it?">
					<select
						className="field"
						onChange={(event) => setDocType(event.target.value)}
						required
						value={docType}
					>
						{types.map(({ key, label }) => (
							<option key={key} value={key}>
								{label}
							</option>
						))}
					</select>
				</Field>
			</div>
			<Field label="Issued by" optional>
				<input
					autoComplete="off"
					className="field"
					onChange={(event) => setIssuer(event.target.value)}
					value={issuer}
				/>
			</Field>
			<Field label="Tags, separated by commas" optional>
				<input
					autoComplete="off"
					className="field"
					onChange={(event) => setTags(event.target.value)}
					value={tags}
				/>
			</Field>
			<IdNumberWarning texts={[title, issuer, tags]} />
			<FormError error={error} />
			<FormButtons
				onCancel={onCancel}
				onRemove={() => run(onRemove)}
				pending={pending}
				removeLabel="Delete document"
			/>
		</form>
	);
}
