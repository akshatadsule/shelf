import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Route } from "#/routes/_authed/documents/new";
import { createDocumentFn } from "#/server/documents.functions.ts";
import { ShelfError } from "#/server/errors.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("#/server/documents.functions.ts", () => ({
	createDocumentFn: vi.fn(),
	listDocumentTypesFn: vi.fn(),
}));
vi.mock("#/server/people.functions.ts", () => ({ listPeopleFn: vi.fn() }));

afterEach(() => {
	vi.restoreAllMocks();
});

const personId = "00000000-0000-4000-8000-000000000003";

test("sends the document and its file in one call", async () => {
	vi.spyOn(Route, "useLoaderData").mockReturnValue({
		people: [{ id: personId, name: "Alex", email: null, isYou: false }],
		types: [{ key: "passport", label: "Passport", replaces: true }],
	});
	vi.mocked(createDocumentFn).mockRejectedValue(
		new ShelfError("CONFLICT", "That Drive file is already in the catalog")
	);
	const NewDocument = Route.options.component;
	if (!NewDocument) {
		throw new Error("The new document route has no component");
	}
	renderWithRouter(<NewDocument />);

	const fill = (label: string, value: string) =>
		fireEvent.change(screen.getByLabelText(label), { target: { value } });
	await screen.findByRole("heading", { name: "New document" });
	fill("Title", "Sample passport");
	fill("Type", "passport");
	fill("Person", personId);
	fill("Drive link or file ID", "fakeDriveFileId123");
	fill("Expires on", "2030-01-01");
	fireEvent.click(screen.getByRole("button", { name: "Create" }));

	await waitFor(() =>
		expect(createDocumentFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				title: "Sample passport",
				docType: "passport",
				personId,
				issuer: "",
				tags: [],
				version: {
					driveFile: "fakeDriveFileId123",
					effectiveFrom: "",
					expiresOn: "2030-01-01",
					notes: "",
				},
			},
		})
	);
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"That Drive file is already in the catalog"
	);
});
