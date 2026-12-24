import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import {
	DocumentFields,
	readDocumentFields,
} from "#/components/document-fields.tsx";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import {
	createDocumentFn,
	listDocumentTypesFn,
} from "#/server/documents.functions.ts";

export const Route = createFileRoute("/_authed/documents/new")({
	loader: () => listDocumentTypesFn(),
	component: NewDocument,
});

function NewDocument() {
	const types = Route.useLoaderData();
	const navigate = useNavigate();
	const createDocument = useServerFn(createDocumentFn);
	const { error, pending, run } = useAction();

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const fields = readDocumentFields(event.currentTarget);
		await run(async () => {
			const { id } = await createDocument({ data: fields });
			await navigate({
				to: "/documents/$documentId",
				params: { documentId: id },
			});
		});
	}

	return (
		<div className="flex flex-col gap-4">
			<h1 className="text-2xl font-bold">New document</h1>
			<form className="flex max-w-md flex-col gap-2" onSubmit={handleSubmit}>
				<DocumentFields types={types} />
				<div>
					<button className="border px-2" disabled={pending} type="submit">
						Create
					</button>
				</div>
				<FormError error={error} />
			</form>
		</div>
	);
}
