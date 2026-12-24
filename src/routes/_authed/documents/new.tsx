import {
	createFileRoute,
	useHydrated,
	useLocation,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AddDocumentForm } from "#/components/add-document-form.tsx";
import { BackLink } from "#/components/back-link.tsx";
import { checkOnVisit } from "#/lib/check-on-visit.ts";
import {
	addVersionFn,
	createDocumentFn,
	listDocumentsFn,
	listDocumentTypesFn,
} from "#/server/documents.functions.ts";
import { listPeopleFn } from "#/server/people.functions.ts";

export const Route = createFileRoute("/_authed/documents/new")({
	shouldReload: checkOnVisit,
	loader: async () => {
		const [documents, people, types] = await Promise.all([
			listDocumentsFn(),
			listPeopleFn(),
			listDocumentTypesFn(),
		]);
		return { documents, people, types };
	},
	component: NewDocument,
});

function NewDocument() {
	const { documents, people, types } = Route.useLoaderData();
	const navigate = useNavigate();
	const router = useRouter();
	const createDocument = useServerFn(createDocumentFn);
	const addVersion = useServerFn(addVersionFn);
	// The server can't see navigation state, so wait for hydration to use it.
	const hydrated = useHydrated();
	const pasted = useLocation({ select: ({ state }) => state.driveLink });
	const driveLink = (hydrated && pasted) || "";

	async function openSaved(documentId: string) {
		// Pages in memory don't have what was just saved.
		router.clearCache();
		await navigate({ to: "/documents/$documentId", params: { documentId } });
	}

	return (
		<>
			<BackLink />
			<h1 className="mt-3 mb-5 text-2xl font-semibold">Add a document</h1>
			<AddDocumentForm
				documents={documents}
				driveLink={driveLink}
				key={driveLink}
				onAddVersion={async (version) => {
					await addVersion({ data: version });
					await openSaved(version.documentId);
				}}
				onCreate={async (document) => {
					const { id } = await createDocument({ data: document });
					await openSaved(id);
				}}
				people={people}
				types={types}
			/>
		</>
	);
}
