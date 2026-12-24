import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { confirmAction } from "#/components/confirm-action.ts";
import { Route } from "#/routes/_authed/documents/$documentId";
import {
	addVersionFn,
	deleteDocumentFn,
	deleteVersionFn,
	updateDocumentFn,
	updateVersionFn,
} from "#/server/documents.functions.ts";
import type { DocumentDetail, Version } from "#/server/documents.server.ts";
import { ShelfError } from "#/server/errors.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";
import { sampleDocument } from "#/test/sample-document.ts";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("#/components/confirm-action.ts", () => ({ confirmAction: vi.fn() }));
vi.mock("#/server/documents.functions.ts", () => ({
	addVersionFn: vi.fn(),
	deleteDocumentFn: vi.fn(),
	deleteVersionFn: vi.fn(),
	getDocumentFn: vi.fn(),
	listDocumentTypesFn: vi.fn(),
	updateDocumentFn: vi.fn(),
	updateVersionFn: vi.fn(),
}));
vi.mock("#/server/people.functions.ts", () => ({ listPeopleFn: vi.fn() }));

const personId = "00000000-0000-4000-8000-000000000003";
const current: Version = {
	id: "00000000-0000-4000-8000-000000000002",
	driveFileId: "fakeDriveFileId123",
	effectiveFrom: "2020-01-01",
	expiresOn: "2030-01-01",
	notes: null,
	addedBy: "someone@example.com",
	addedAt: "2020-01-02T10:00:00.000Z",
};
const earlier: Version = {
	...current,
	id: "00000000-0000-4000-8000-00000000000a",
	driveFileId: "fakeOlderFileId123",
	effectiveFrom: "2010-01-01",
	expiresOn: "2020-01-01",
};
const upcoming: Version = {
	...current,
	id: "00000000-0000-4000-8000-00000000000b",
	driveFileId: "fakeNewerFileId123",
	effectiveFrom: "2029-12-01",
	expiresOn: null,
};

const START = /^Valid from/u;
const EXPIRES = /^Expires/u;
const EXPIRES_SOON = /Expires in 20 days$/u;
const NOTES = /^Notes/u;
const ISSUER = /^Issued by/u;
const ALREADY = /already in Shelf/u;
const ID_WARNING = /looks like an ID or account number/u;
const NEW_LINK = "https://drive.google.com/file/d/fake-new-file-1/view";
const EARLIER_PERIOD = "Jan 1, 2010 to Jan 1, 2020";

afterEach(() => {
	vi.restoreAllMocks();
	vi.resetAllMocks();
});

async function setup(overrides: Partial<DocumentDetail> = {}) {
	const document: DocumentDetail = {
		...sampleDocument({
			issuer: "Exampleland",
			person: "Alex",
			personId,
			tags: ["travel"],
			versionCount: 2,
			driveFileIds: [current.driveFileId, earlier.driveFileId],
		}),
		currentVersionId: current.id,
		docTypeReplaces: true,
		versions: [current, earlier],
		...overrides,
	};
	vi.spyOn(Route, "useLoaderData").mockReturnValue({
		document,
		people: [{ id: personId, name: "Alex", email: null, isYou: false }],
		types: [{ key: "passport", label: "Passport", replaces: true }],
	});
	const DocumentPage = Route.options.component;
	if (!DocumentPage) {
		throw new Error("The document route has no component");
	}
	renderWithRouter(<DocumentPage />);
	await screen.findByRole("heading", { name: document.title });
	return document;
}

function click(name: string) {
	fireEvent.click(screen.getByRole("button", { name }));
}

function fill(label: string | RegExp, value: string) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function section(title: string) {
	const element = screen
		.getByRole("heading", { name: title })
		.closest("section");
	if (!element) {
		throw new Error("The heading is not in a section");
	}
	return within(element);
}

test("shows the current file apart from upcoming and earlier ones", async () => {
	await setup({
		hasUpcoming: true,
		versions: [upcoming, current, earlier],
	});

	expect(screen.getByText("Alex · Exampleland · travel")).toBeVisible();
	const card = within(screen.getByRole("region", { name: "Current file" }));
	expect(card.getByText("Active version")).toBeVisible();
	expect(card.getByText("Jan 1, 2020 to Jan 1, 2030")).toBeVisible();
	const link = card.getByRole("link", { name: "Open in Drive" });
	expect(link).toHaveAttribute(
		"href",
		"https://drive.google.com/file/d/fakeDriveFileId123/view"
	);
	expect(link).toHaveAttribute("rel", "noreferrer");
	expect(section("Upcoming").getByText("From Dec 1, 2029")).toBeVisible();
	expect(
		section("Earlier files").getByRole("link", {
			name: `Open file in Drive: ${EARLIER_PERIOD}`,
		})
	).toHaveAttribute(
		"href",
		"https://drive.google.com/file/d/fakeOlderFileId123/view"
	);
});

test("never offers an upcoming file as the current one", async () => {
	await setup({
		current: null,
		currentVersionId: null,
		daysLeft: null,
		hasUpcoming: true,
		versions: [upcoming],
	});

	expect(screen.getByText("Not yet in effect")).toBeVisible();
	expect(
		screen.queryByRole("link", { name: "Open in Drive" })
	).not.toBeInTheDocument();
	expect(section("Upcoming").getByText("From Dec 1, 2029")).toBeVisible();
});

test("warns on an active file that expires soon", async () => {
	await setup({ daysLeft: 20 });
	expect(screen.getByText("Active version")).toBeVisible();
	expect(screen.getByText(EXPIRES_SOON)).toBeVisible();
});

test("keeps showing an expired file as expired", async () => {
	await setup({ daysLeft: -5, isExpired: true });

	expect(screen.getByText("Expired Jan 1, 2030")).toBeVisible();
	expect(screen.queryByText("Active version")).not.toBeInTheDocument();
	expect(screen.getByRole("link", { name: "Open in Drive" })).toHaveAttribute(
		"href",
		"https://drive.google.com/file/d/fakeDriveFileId123/view"
	);
});

test("adds a newer file and closes the form", async () => {
	const document = await setup();
	click("Add newer file");

	fill("Drive link", "https://drive.google.com/file/d/fakeOlderFileId123/view");
	fill(START, "2029-12-01");
	expect(screen.getByText(ALREADY)).toBeVisible();
	click("Save");
	expect(addVersionFn).not.toHaveBeenCalled();

	fill("Drive link", NEW_LINK);
	click("Save");
	await waitFor(() =>
		expect(addVersionFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				documentId: document.id,
				driveFile: NEW_LINK,
				effectiveFrom: "2029-12-01",
				expiresOn: "",
				notes: "",
			},
		})
	);
	await waitFor(() =>
		expect(screen.queryByLabelText("Drive link")).not.toBeInTheDocument()
	);
});

test("offers no second file when the type keeps one per document", async () => {
	await setup({ docTypeReplaces: false, versions: [current] });
	expect(
		screen.queryByRole("button", { name: "Add newer file" })
	).not.toBeInTheDocument();
});

test("offers to add a file when there is none", async () => {
	await setup({
		current: null,
		currentVersionId: null,
		docTypeReplaces: false,
		driveFileIds: [],
		versionCount: 0,
		versions: [],
	});
	expect(screen.getByText("No file")).toBeVisible();
	click("Add file");
	expect(screen.getByLabelText("Drive link")).toBeVisible();
});

test("edits an earlier file and keeps the form open on an error", async () => {
	vi.mocked(updateVersionFn).mockRejectedValue(
		new ShelfError("NOT_FOUND", "Version not found")
	);
	await setup();
	click(`Edit file: ${EARLIER_PERIOD}`);
	fill(EXPIRES, "2019-06-01");
	fill(NOTES, "000-00-0000");
	expect(screen.getByText(ID_WARNING)).toBeVisible();
	fill(NOTES, "Old one");
	click("Save");

	expect(await screen.findByRole("alert")).toHaveTextContent(
		"Version not found"
	);
	expect(updateVersionFn).toHaveBeenCalledExactlyOnceWith({
		data: {
			id: earlier.id,
			effectiveFrom: "2010-01-01",
			expiresOn: "2019-06-01",
			notes: "Old one",
		},
	});
	expect(screen.getByLabelText(NOTES)).toHaveValue("Old one");
});

test("removes a file only after confirmation", async () => {
	await setup();
	click("Edit dates and notes");
	vi.mocked(confirmAction).mockReturnValueOnce(false);
	click("Remove file");
	await waitFor(() =>
		expect(screen.getByRole("button", { name: "Remove file" })).toBeEnabled()
	);
	expect(deleteVersionFn).not.toHaveBeenCalled();

	vi.mocked(confirmAction).mockReturnValueOnce(true);
	click("Remove file");
	await waitFor(() =>
		expect(deleteVersionFn).toHaveBeenCalledExactlyOnceWith({
			data: { id: current.id },
		})
	);
});

test("edits the details", async () => {
	const document = await setup();
	click("Edit details");
	fill("Name", "Renamed passport");
	fill("Who is it for?", "");
	fill(ISSUER, "Samplonia");
	click("Save");

	await waitFor(() =>
		expect(updateDocumentFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				id: document.id,
				title: "Renamed passport",
				docType: "passport",
				personId: "",
				issuer: "Samplonia",
				tags: ["travel"],
			},
		})
	);
});

test("deletes the document only after confirmation", async () => {
	const document = await setup();
	click("Edit details");
	vi.mocked(confirmAction).mockReturnValueOnce(false);
	click("Delete document");
	await waitFor(() =>
		expect(
			screen.getByRole("button", { name: "Delete document" })
		).toBeEnabled()
	);
	expect(deleteDocumentFn).not.toHaveBeenCalled();

	vi.mocked(confirmAction).mockReturnValueOnce(true);
	click("Delete document");
	await waitFor(() =>
		expect(deleteDocumentFn).toHaveBeenCalledExactlyOnceWith({
			data: { id: document.id },
		})
	);
});
