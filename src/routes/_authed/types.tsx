import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { useState } from "react";
import { confirmAction } from "#/components/confirm-action.ts";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import { DOCUMENT_TYPE_KEY } from "#/lib/document-types.ts";
import {
	createDocumentTypeFn,
	deleteDocumentTypeFn,
	listDocumentTypesFn,
	updateDocumentTypeFn,
} from "#/server/documents.functions.ts";
import type { DocumentType } from "#/server/documents.server.ts";

export const Route = createFileRoute("/_authed/types")({
	loader: () => listDocumentTypesFn(),
	component: TypesPage,
});

function TypesPage() {
	const types = Route.useLoaderData();

	return (
		<div className="flex flex-col gap-6">
			<h1 className="text-2xl font-bold">Document types</h1>
			<table className="w-full text-left">
				<thead>
					<tr>
						<th>Key</th>
						<th>Label</th>
						<th>New files replace older ones</th>
						<th>
							<span className="sr-only">Actions</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{types.map((type) => (
						<TypeRow key={type.key} type={type} />
					))}
				</tbody>
			</table>
			<NewTypeForm />
		</div>
	);
}

function TypeRow({ type }: { type: DocumentType }) {
	const router = useRouter();
	const updateType = useServerFn(updateDocumentTypeFn);
	const deleteType = useServerFn(deleteDocumentTypeFn);
	const [editing, setEditing] = useState(false);
	const { error, pending, run } = useAction();

	async function handleSave(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		const saved = await run(async () => {
			await updateType({
				data: {
					key: type.key,
					label: String(data.get("label") ?? ""),
					replaces: data.get("replaces") === "on",
				},
			});
			await router.invalidate();
		});
		if (saved) {
			setEditing(false);
		}
	}

	async function handleDelete() {
		if (!confirmAction(`Delete the type "${type.label}"?`)) {
			return;
		}
		await run(async () => {
			await deleteType({ data: { key: type.key } });
			await router.invalidate();
		});
	}

	if (editing) {
		return (
			<tr className="border-t">
				<td>
					<code>{type.key}</code>
				</td>
				<td colSpan={3}>
					<form
						className="flex flex-wrap items-center gap-2"
						onSubmit={handleSave}
					>
						<label>
							Label{" "}
							<input
								className="border p-1"
								defaultValue={type.label}
								name="label"
								required
							/>
						</label>
						<label>
							<input
								defaultChecked={type.replaces}
								name="replaces"
								type="checkbox"
							/>{" "}
							New files replace older ones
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
		<tr className="border-t">
			<td>
				<code>{type.key}</code>
			</td>
			<td>{type.label}</td>
			<td>{type.replaces ? "Yes" : "No"}</td>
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

function NewTypeForm() {
	const router = useRouter();
	const createType = useServerFn(createDocumentTypeFn);
	const { error, pending, run } = useAction();

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const data = new FormData(form);
		const created = await run(async () => {
			await createType({
				data: {
					key: String(data.get("key") ?? "").trim(),
					label: String(data.get("label") ?? ""),
					replaces: data.get("replaces") === "on",
				},
			});
			await router.invalidate();
		});
		if (created) {
			form.reset();
		}
	}

	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-xl font-bold">New type</h2>
			<form className="flex max-w-md flex-col gap-2" onSubmit={handleSubmit}>
				<label className="flex flex-col">
					Key (lowercase letters, numbers and underscores)
					<input
						className="border p-1"
						name="key"
						pattern={DOCUMENT_TYPE_KEY.source}
						required
						title="Start with a lowercase letter; use only lowercase letters, numbers and underscores"
					/>
				</label>
				<label className="flex flex-col">
					Label
					<input className="border p-1" name="label" required />
				</label>
				<label>
					<input defaultChecked name="replaces" type="checkbox" /> New files
					replace older ones
				</label>
				<div>
					<button className="border px-2" disabled={pending} type="submit">
						Create type
					</button>
				</div>
				<FormError error={error} />
			</form>
		</section>
	);
}
