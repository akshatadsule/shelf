import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { confirmAction } from "#/components/confirm-action.ts";
import { Route } from "#/routes/_authed/types";
import {
	createDocumentTypeFn,
	deleteDocumentTypeFn,
	updateDocumentTypeFn,
} from "#/server/documents.functions.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("#/components/confirm-action.ts", () => ({ confirmAction: vi.fn() }));
vi.mock("#/server/documents.functions.ts", () => ({
	createDocumentTypeFn: vi.fn(),
	deleteDocumentTypeFn: vi.fn(),
	listDocumentTypesFn: vi.fn(),
	updateDocumentTypeFn: vi.fn(),
}));

const SEPARATE = /^Keep it as a separate document/u;
const DEFAULT_TAGS = /^Default tags/u;
const REPLACES = /^It replaces the older one/u;

afterEach(() => {
	vi.restoreAllMocks();
	vi.resetAllMocks();
});

async function setup() {
	vi.spyOn(Route, "useLoaderData").mockReturnValue([
		{ key: "passport", label: "Passport", replaces: true, defaultTags: ["id"] },
		{ key: "receipt", label: "Receipt", replaces: false, defaultTags: [] },
	]);
	const TypesPage = Route.options.component;
	if (!TypesPage) {
		throw new Error("The types route has no component");
	}
	renderWithRouter(<TypesPage />);
	await screen.findByRole("heading", { name: "Document types" });
}

function click(name: string) {
	fireEvent.click(screen.getByRole("button", { name }));
}

function fillName(value: string) {
	fireEvent.change(screen.getByLabelText("Name"), { target: { value } });
}

function fillTags(value: string) {
	fireEvent.change(screen.getByLabelText(DEFAULT_TAGS), { target: { value } });
}

test("adds a type with a key made from its name, unless the name is taken", async () => {
	await setup();
	click("Add type");
	fillName("receipt");
	click("Save");
	expect(
		screen.getByText("There is already a type with this name.")
	).toBeVisible();
	expect(createDocumentTypeFn).not.toHaveBeenCalled();

	fillName("School report");
	fireEvent.click(screen.getByRole("radio", { name: SEPARATE }));
	fillTags("school, , kids ");
	click("Save");
	await waitFor(() =>
		expect(createDocumentTypeFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				key: "school_report",
				label: "School report",
				replaces: false,
				defaultTags: ["school", "kids"],
			},
		})
	);
});

test("renames a type without changing its key", async () => {
	await setup();
	click("Edit Receipt");
	expect(screen.getByRole("radio", { name: SEPARATE })).toBeChecked();
	fireEvent.click(screen.getByRole("radio", { name: REPLACES }));
	fillName("Proof of purchase");
	click("Save");

	await waitFor(() =>
		expect(updateDocumentTypeFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				key: "receipt",
				label: "Proof of purchase",
				replaces: true,
				defaultTags: [],
			},
		})
	);
});

test("shows and changes a type's default tags", async () => {
	await setup();
	expect(screen.getByText("id")).toBeVisible();
	click("Edit Passport");
	expect(screen.getByLabelText(DEFAULT_TAGS)).toHaveValue("id");
	fillTags("id, travel");
	click("Save");

	await waitFor(() =>
		expect(updateDocumentTypeFn).toHaveBeenCalledExactlyOnceWith({
			data: {
				key: "passport",
				label: "Passport",
				replaces: true,
				defaultTags: ["id", "travel"],
			},
		})
	);
});

test("deletes a type only after confirmation", async () => {
	await setup();
	click("Edit Passport");
	vi.mocked(confirmAction).mockReturnValueOnce(false);
	click("Delete type");
	await waitFor(() =>
		expect(screen.getByRole("button", { name: "Delete type" })).toBeEnabled()
	);
	expect(deleteDocumentTypeFn).not.toHaveBeenCalled();

	vi.mocked(confirmAction).mockReturnValueOnce(true);
	click("Delete type");
	await waitFor(() =>
		expect(deleteDocumentTypeFn).toHaveBeenCalledExactlyOnceWith({
			data: { key: "passport" },
		})
	);
});
