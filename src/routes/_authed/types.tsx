import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { useRef, useState } from "react";
import { BackLink } from "#/components/back-link.tsx";
import { confirmAction } from "#/components/confirm-action.ts";
import { EditRow } from "#/components/edit-row.tsx";
import { FormError } from "#/components/form-error.tsx";
import {
	Choice,
	DefaultTagsField,
	Field,
	FormButtons,
} from "#/components/form-fields.tsx";
import { useAction } from "#/components/use-action.ts";
import { splitTags } from "#/lib/add-document.ts";
import { checkOnVisit } from "#/lib/check-on-visit.ts";
import { hasLabel, newTypeKey } from "#/lib/document-types.ts";
import {
	createDocumentTypeFn,
	deleteDocumentTypeFn,
	listDocumentTypesFn,
	updateDocumentTypeFn,
} from "#/server/documents.functions.ts";
import type { DocumentType } from "#/server/documents.server.ts";

export const Route = createFileRoute("/_authed/types")({
	shouldReload: checkOnVisit,
	loader: () => listDocumentTypesFn(),
	component: TypesPage,
});

const ADD = "+add";

function TypesPage() {
	const types = Route.useLoaderData();
	const router = useRouter();
	const createType = useServerFn(createDocumentTypeFn);
	const updateType = useServerFn(updateDocumentTypeFn);
	const deleteType = useServerFn(deleteDocumentTypeFn);
	// The one open form: ADD, which can't be a key, or a type's key.
	const [open, setOpen] = useState<string | null>(null);
	const close = () => setOpen(null);
	const toggle = (form: string) => setOpen(open === form ? null : form);

	async function refresh() {
		await router.invalidate();
		close();
	}

	const typeList = (title: string, hint: string, listed: DocumentType[]) =>
		listed.length > 0 ? (
			<section className="mt-7">
				<h2 className="font-semibold">{title}</h2>
				<p className="text-soft mb-2 text-sm">{hint}</p>
				<ul>
					{listed.map((type) => (
						<EditRow
							detail={type.defaultTags.join(", ")}
							key={type.key}
							name={type.label}
							onEdit={() => toggle(type.key)}
							open={open === type.key}
						>
							<TypeForm
								onCancel={close}
								onRemove={async () => {
									if (confirmAction(`Delete the type “${type.label}”?`)) {
										await deleteType({ data: { key: type.key } });
										await refresh();
									}
								}}
								onSave={async (fields) => {
									await updateType({ data: { key: type.key, ...fields } });
									await refresh();
								}}
								others={types.filter(({ key }) => key !== type.key)}
								type={type}
							/>
						</EditRow>
					))}
				</ul>
			</section>
		) : null;

	return (
		<>
			<BackLink />
			<div className="mt-3 flex items-center gap-3">
				<h1 className="mr-auto text-2xl font-semibold">Document types</h1>
				<button
					aria-expanded={open === ADD}
					className="btn"
					onClick={() => toggle(ADD)}
					type="button"
				>
					Add type
				</button>
			</div>
			{open === ADD ? (
				<div className="mt-5">
					<TypeForm
						onCancel={close}
						onSave={async (fields) => {
							await createType({
								data: { key: newTypeKey(fields.label, types), ...fields },
							});
							await refresh();
						}}
						others={types}
					/>
				</div>
			) : null}
			{typeList(
				"Renewed over time",
				"A newer file replaces the older one, which stays in the history.",
				types.filter(({ replaces }) => replaces)
			)}
			{typeList(
				"Kept separately",
				"Every file is a document of its own.",
				types.filter(({ replaces }) => !replaces)
			)}
		</>
	);
}

interface TypeFormProps {
	onCancel: () => void;
	onRemove?: () => Promise<unknown>;
	onSave: (fields: Omit<DocumentType, "key">) => Promise<unknown>;
	// The other types, whose names are taken.
	others: DocumentType[];
	type?: DocumentType;
}

function TypeForm({ onCancel, onRemove, onSave, others, type }: TypeFormProps) {
	const { error, pending, run } = useAction();
	const labelInput = useRef<HTMLInputElement>(null);
	const [label, setLabel] = useState(type?.label ?? "");
	const [replaces, setReplaces] = useState(type?.replaces ?? true);
	const [tags, setTags] = useState(type?.defaultTags.join(", ") ?? "");
	const taken = hasLabel(others, label);

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (taken) {
			labelInput.current?.focus();
			return;
		}
		await run(() => onSave({ label, replaces, defaultTags: splitTags(tags) }));
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<div>
				<Field label="Name">
					<input
						aria-describedby="label-message"
						aria-invalid={taken}
						autoComplete="off"
						className="field"
						onChange={(event) => setLabel(event.target.value)}
						ref={labelInput}
						required
						value={label}
					/>
				</Field>
				<p
					className="text-bad mt-1.5 text-sm empty:hidden"
					id="label-message"
					role="status"
				>
					{taken ? "There is already a type with this name." : null}
				</p>
			</div>
			<fieldset>
				<legend className="mb-2 font-medium">When a newer file arrives</legend>
				<div className="flex flex-col gap-2.5">
					<Choice
						checked={replaces}
						hint="Like a passport or an insurance policy."
						name="replaces"
						onSelect={() => setReplaces(true)}
					>
						It replaces the older one
					</Choice>
					<Choice
						checked={!replaces}
						hint="Like a receipt or a tax return."
						name="replaces"
						onSelect={() => setReplaces(false)}
					>
						Keep it as a separate document
					</Choice>
				</div>
			</fieldset>
			<DefaultTagsField onChange={setTags} value={tags} />
			<FormError error={error} />
			<FormButtons
				onCancel={onCancel}
				onRemove={onRemove ? () => run(onRemove) : undefined}
				pending={pending}
				removeLabel="Delete type"
			/>
		</form>
	);
}
