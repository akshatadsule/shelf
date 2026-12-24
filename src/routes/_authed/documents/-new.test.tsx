import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Route } from "#/routes/_authed/documents/new";
import {
	addVersionFn,
	createDocumentFn,
} from "#/server/documents.functions.ts";
import { ShelfError } from "#/server/errors.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";
import { sampleDocument } from "#/test/sample-document.ts";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("#/server/documents.functions.ts", () => ({
	addVersionFn: vi.fn(),
	createDocumentFn: vi.fn(),
	listDocumentsFn: vi.fn(),
	listDocumentTypesFn: vi.fn(),
}));
vi.mock("#/server/people.functions.ts", () => ({ listPeopleFn: vi.fn() }));

const LINK = "https://drive.google.com/file/d/fake-new-file-1/view";
const personId = "00000000-0000-4000-8000-000000000003";
const existing = sampleDocument({
	issuer: "Exampleland",
	person: "Alex",
	personId,
	driveFileIds: ["fakeDriveFileId123", "fake-older-file"],
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.mocked(addVersionFn).mockReset();
	vi.mocked(createDocumentFn).mockReset();
});

function fill(label: string | RegExp, value: string) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function setup() {
	vi.spyOn(Route, "useLoaderData").mockReturnValue({
		documents: [existing],
		people: [{ id: personId, name: "Alex", email: null, isYou: false }],
		types: [
			{
				key: "passport",
				label: "Passport",
				replaces: true,
				defaultTags: ["id"],
			},
			{
				key: "tax_return",
				label: "Tax return",
				replaces: false,
				defaultTags: ["tax"],
			},
		],
	});
	const NewDocument = Route.options.component;
	if (!NewDocument) {
		throw new Error("The new document route has no component");
	}
	renderWithRouter(<NewDocument />);
	await screen.findByRole("heading", { name: "Add a document" });
}

const TAGS = /^Tags/u;
const DEFAULT_TAGS = /^Default tags/u;
const NEWER = /This is the newer one/u;
const GOES_TO_HISTORY = /will go into the history/u;
const RENEWED = /^Renewed over time/u;
const TYPE_TAKEN = /already a type with this name/u;
const ISSUER = /^Issued by/u;
const START = /^Valid from/u;
const EXPIRES = /^Expires/u;
const save = () =>
	fireEvent.click(screen.getByRole("button", { name: "Save" }));

test("creates a separate document and shows a server error", async () => {
	vi.mocked(createDocumentFn).mockRejectedValue(
		new ShelfError("CONFLICT", "That Drive file is already in the catalog")
	);
	await setup();
	fill("Drive link", LINK);
	fireEvent.click(screen.getByLabelText("Alex"));
	fill("What is it?", "passport");
	fill(ISSUER, "Samplonia");
	fill(EXPIRES, "2030-01-01");
	expect(screen.getByLabelText("Keep it as a separate document")).toBeChecked();
	expect(screen.getByLabelText("Name")).toHaveValue("Samplonia passport");
	save();

	await waitFor(() =>
		expect(createDocumentFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				title: "Samplonia passport",
				docType: "passport",
				personId,
				issuer: "Samplonia",
				tags: ["id"],
				version: {
					driveFile: LINK,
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
	expect(addVersionFn).not.toHaveBeenCalled();
});

test("tags follow the type until someone edits them", async () => {
	await setup();
	fill("What is it?", "passport");
	expect(screen.getByLabelText(TAGS)).toHaveValue("id");
	fill("What is it?", "tax_return");
	expect(screen.getByLabelText(TAGS)).toHaveValue("tax");

	// Removing the defaults sticks, even when the type changes.
	fill(TAGS, "");
	fill("What is it?", "passport");
	expect(screen.getByLabelText(TAGS)).toHaveValue("");
});

test("adds a new type along with the document", async () => {
	vi.mocked(createDocumentFn).mockResolvedValue({ id: existing.id });
	await setup();
	fill("Drive link", LINK);
	fireEvent.click(screen.getByLabelText("Household"));
	fill("What is it?", "+new");
	fill("New type name", "passport");
	save();
	expect(screen.getByText(TYPE_TAKEN)).toBeVisible();
	expect(createDocumentFn).not.toHaveBeenCalled();

	fill("New type name", "School report");
	const renewed = screen.getByRole("checkbox", { name: RENEWED });
	expect(renewed).toBeChecked();
	fireEvent.click(renewed);
	expect(screen.getByLabelText("Name")).toHaveValue("School report");
	fill(DEFAULT_TAGS, "school");
	save();

	await waitFor(() =>
		expect(createDocumentFn).toHaveBeenCalledExactlyOnceWith({
			data: expect.objectContaining({
				title: "School report",
				docType: "school_report",
				tags: ["school"],
				newType: {
					key: "school_report",
					label: "School report",
					replaces: false,
					defaultTags: ["school"],
				},
			}),
		})
	);
});

test("adds a newer file to the matching document", async () => {
	await setup();
	fill("Drive link", LINK);
	fireEvent.click(screen.getByLabelText("Alex"));
	fill("What is it?", "passport");
	fill(ISSUER, "exampleland");
	expect(screen.getByRole("radio", { name: NEWER })).toBeChecked();
	expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();

	// Without a start date the dated file would stay current.
	save();
	expect(addVersionFn).not.toHaveBeenCalled();
	fill(START, "2019-01-01");
	expect(screen.getByText(GOES_TO_HISTORY)).toBeVisible();
	fill(START, "2029-12-01");
	save();

	await waitFor(() =>
		expect(addVersionFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				documentId: existing.id,
				driveFile: LINK,
				effectiveFrom: "2029-12-01",
				expiresOn: "",
				notes: "",
			},
		})
	);
	expect(createDocumentFn).not.toHaveBeenCalled();
});

test("asks when the issuer is missing", async () => {
	await setup();
	fill("Drive link", LINK);
	fireEvent.click(screen.getByLabelText("Alex"));
	fill("What is it?", "passport");
	save();
	expect(createDocumentFn).not.toHaveBeenCalled();
	expect(addVersionFn).not.toHaveBeenCalled();
});

test("refuses a file that is already registered, even an older one", async () => {
	await setup();
	fill("Drive link", "https://drive.google.com/file/d/fake-older-file/view");
	expect(
		screen.getByRole("link", { name: "Sample passport (Alex)" })
	).toHaveAttribute("href", `/documents/${existing.id}`);
	fireEvent.click(screen.getByLabelText("Household"));
	fill("What is it?", "passport");
	save();
	expect(createDocumentFn).not.toHaveBeenCalled();
});
