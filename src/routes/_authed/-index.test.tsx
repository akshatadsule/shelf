import { screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Route } from "#/routes/_authed/index";
import type { DocumentSummary } from "#/server/documents.server.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";

vi.mock("#/server/documents.functions.ts", () => ({
	listDocumentsFn: vi.fn(),
}));

afterEach(() => {
	vi.restoreAllMocks();
});

const sample: DocumentSummary = {
	id: "00000000-0000-4000-8000-000000000001",
	title: "Sample passport",
	docType: "passport",
	docTypeLabel: "Passport",
	person: "Alex Example",
	personId: "00000000-0000-4000-8000-000000000003",
	issuer: null,
	tags: ["travel"],
	restricted: false,
	versionCount: 1,
	current: {
		id: "00000000-0000-4000-8000-000000000002",
		driveFileId: "fakeDriveFileId123",
		effectiveFrom: "2020-01-01",
		expiresOn: null,
	},
	isExpired: true,
};

function renderHome(documents: DocumentSummary[]) {
	vi.spyOn(Route, "useLoaderData").mockReturnValue(documents);
	const Home = Route.options.component;
	if (!Home) {
		throw new Error("The home route has no component");
	}
	return renderWithRouter(<Home />);
}

test("home page renders a main heading", async () => {
	renderHome([]);

	expect(
		await screen.findByRole("heading", { level: 1, name: "Documents" })
	).toBeInTheDocument();
	expect(screen.getByText("No documents yet.")).toBeInTheDocument();
});

test("lists documents with their status", async () => {
	renderHome([sample]);

	expect(
		await screen.findByRole("link", { name: "Sample passport" })
	).toHaveAttribute("href", `/documents/${sample.id}`);
	expect(screen.getByText("Expired")).toBeInTheDocument();
});
