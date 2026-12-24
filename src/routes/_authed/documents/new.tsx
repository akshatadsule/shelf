import {
	createFileRoute,
	useLocation,
	useNavigate,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import {
	DocumentFields,
	readDocumentFields,
} from "#/components/document-fields.tsx";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import {
	readVersionFields,
	VersionFields,
} from "#/components/version-fields.tsx";
import {
	createDocumentFn,
	listDocumentTypesFn,
} from "#/server/documents.functions.ts";
import { listPeopleFn } from "#/server/people.functions.ts";

export const Route = createFileRoute("/_authed/documents/new")({
	loader: async () => {
		const [people, types] = await Promise.all([
			listPeopleFn(),
			listDocumentTypesFn(),
		]);
		return { people, types };
	},
	component: NewDocument,
});

function NewDocument() {
	const { people, types } = Route.useLoaderData();
	const driveLink = useLocation({ select: ({ state }) => state.driveLink });
	const navigate = useNavigate();
	const createDocument = useServerFn(createDocumentFn);
	const { error, pending, run } = useAction();

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const fields = readDocumentFields(event.currentTarget);
		const version = readVersionFields(event.currentTarget);
		await run(async () => {
			const { id } = await createDocument({
				data: { ...fields, version },
			});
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
				<DocumentFields people={people} types={types} />
				<VersionFields driveFile={driveLink} />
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
