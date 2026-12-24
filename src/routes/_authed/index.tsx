import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { FindDocuments } from "#/components/find-documents.tsx";
import { checkOnVisit } from "#/lib/check-on-visit.ts";
import { listDocumentsFn } from "#/server/documents.functions.ts";
import { listPeopleFn } from "#/server/people.functions.ts";

export const Route = createFileRoute("/_authed/")({
	// The search text stays out of the URL: it can name family members, and URLs
	// end up in server logs.
	validateSearch: z.object({ show: z.string().optional().catch(undefined) }),
	shouldReload: checkOnVisit,
	loader: async () => {
		const [documents, people] = await Promise.all([
			listDocumentsFn(),
			listPeopleFn(),
		]);
		return { documents, people };
	},
	component: Home,
});

function Home() {
	const { documents, people } = Route.useLoaderData();
	const { show } = Route.useSearch();

	return <FindDocuments documents={documents} people={people} show={show} />;
}
