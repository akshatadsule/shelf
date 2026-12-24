import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { FindDocuments } from "#/components/find-documents.tsx";
import type { Person } from "#/server/people.server.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";
import { sampleDocument } from "#/test/sample-document.ts";

const OPEN_IN_DRIVE = /in Drive$/u;
const NOT_A_DRIVE_LINK = /That isn’t a link to a Google Drive file/u;

const people: Person[] = [
	{ id: "alex", name: "Alex", email: null, isYou: false },
	{ id: "sam", name: "Sam", email: "sam@example.com", isYou: true },
];

function file(driveFileId: string) {
	return { id: driveFileId, driveFileId, effectiveFrom: null, expiresOn: null };
}

const documents = [
	sampleDocument({
		id: "1",
		title: "Example passport",
		person: "Alex",
		personId: "alex",
		current: file("fake-alex-passport"),
	}),
	sampleDocument({
		id: "2",
		title: "Driver's license",
		docTypeLabel: "Driver's license",
		person: "Sam",
		personId: "sam",
		current: file("fake-sam-license"),
	}),
	sampleDocument({
		id: "3",
		title: "Old passport",
		person: "Sam",
		personId: "sam",
		current: file("fake-sam-expired"),
		daysLeft: -10,
		isExpired: true,
	}),
	sampleDocument({
		id: "4",
		title: "Sample passport",
		person: "Sam",
		personId: "sam",
		current: file("fake-sam-passport"),
	}),
	sampleDocument({
		id: "5",
		title: "Home insurance",
		docTypeLabel: "Home insurance",
		current: file("fake-home-insurance"),
	}),
];

afterEach(() => {
	vi.restoreAllMocks();
});

async function setup(show?: string, list = documents) {
	renderWithRouter(
		<FindDocuments documents={list} people={people} show={show} />
	);
	await screen.findByRole("heading", { level: 1 });
}

function search(text: string) {
	const box = screen.getByRole("searchbox");
	fireEvent.change(box, { target: { value: text } });
	return box;
}

function openLinks() {
	return screen
		.queryAllByRole("link", { name: OPEN_IN_DRIVE })
		.map((link) => link.getAttribute("aria-label"));
}

test("groups by person: you first, household last", async () => {
	await setup();
	expect(
		screen
			.getAllByRole("heading", { level: 2 })
			.map((heading) => heading.textContent)
	).toEqual(["Sam", "Alex", "Household"]);
	expect(
		screen.getByRole("link", {
			name: "Open Home insurance (Household) in Drive",
		})
	).toHaveAttribute(
		"href",
		"https://drive.google.com/file/d/fake-home-insurance/view"
	);
});

test.each([
	[
		"passport",
		[
			"Open Sample passport (Sam) in Drive",
			"Open Old passport (Sam) in Drive",
			"Open Example passport (Alex) in Drive",
		],
	],
	[
		"my latest passport",
		["Open Sample passport (Sam) in Drive", "Open Old passport (Sam) in Drive"],
	],
	["Alex’s passport", ["Open Example passport (Alex) in Drive"]],
	["drivers license", ["Open Driver's license (Sam) in Drive"]],
	["household", ["Open Home insurance (Household) in Drive"]],
	["nothing like this", []],
])("search: %s", async (query, expected) => {
	await setup();
	search(query);
	expect(openLinks()).toEqual(expected);
});

test("ranks an expired file above a document with none", async () => {
	const empty = sampleDocument({
		id: "6",
		title: "Empty passport",
		person: "Alex",
		personId: "alex",
		current: null,
		daysLeft: null,
	});
	await setup(undefined, [
		empty,
		sampleDocument({ id: "7", title: "Late passport", isExpired: true }),
	]);
	search("passport");
	expect(
		screen.getAllByRole("listitem").map((item) => item.textContent)
	).toEqual([
		expect.stringContaining("Late passport"),
		expect.stringContaining("Empty passport"),
	]);
});

test("Enter opens the best match in Drive", async () => {
	const open = vi.spyOn(window, "open").mockReturnValue(null);
	await setup();
	fireEvent.submit(search("my passport"));
	expect(open).toHaveBeenCalledExactlyOnceWith(
		"https://drive.google.com/file/d/fake-sam-passport/view",
		"_blank",
		"noopener,noreferrer"
	);
});

test("filters by person and by renewal", async () => {
	await setup("renewal");
	expect(openLinks()).toEqual(["Open Old passport (Sam) in Drive"]);
	const filters = within(
		screen.getByRole("navigation", { name: "Filter documents" })
	);
	expect(
		filters.getByRole("link", { name: "Needs renewal (1)" })
	).toHaveAttribute("aria-current", "true");
	expect(filters.getByRole("link", { name: "Alex" })).toHaveAttribute(
		"href",
		"/?show=alex"
	);
});

test("offers to widen a filtered search that finds nothing", async () => {
	await setup("alex");
	search("insurance");
	expect(
		screen.getByRole("link", { name: "Search everyone’s documents" })
	).toBeInTheDocument();
});

test("recognizes a pasted Drive link", async () => {
	await setup();
	search("https://drive.google.com/file/d/fake-new-file-1/view");
	expect(screen.getByRole("link", { name: "Add this file" })).toHaveAttribute(
		"href",
		"/documents/new"
	);

	search("https://drive.google.com/file/d/fake-sam-passport/view");
	expect(screen.getByText("This file is already in Shelf.")).toBeVisible();

	search("https://example.com/file");
	expect(screen.getByText(NOT_A_DRIVE_LINK)).toBeVisible();
});

test("invites you to add the first document", async () => {
	await setup(undefined, []);
	expect(
		screen.getByRole("link", { name: "Add your first document" })
	).toHaveAttribute("href", "/documents/new");
});
