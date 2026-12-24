import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { confirmAction } from "#/components/confirm-action.ts";
import { Route } from "#/routes/_authed/people";
import { ShelfError } from "#/server/errors.ts";
import {
	createPersonFn,
	deletePersonFn,
	updatePersonFn,
} from "#/server/people.functions.ts";
import { renderWithRouter } from "#/test/render-with-router.tsx";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("#/components/confirm-action.ts", () => ({ confirmAction: vi.fn() }));
vi.mock("#/server/people.functions.ts", () => ({
	createPersonFn: vi.fn(),
	deletePersonFn: vi.fn(),
	listPeopleFn: vi.fn(),
	updatePersonFn: vi.fn(),
}));

const id = "00000000-0000-4000-8000-000000000003";
const EMAIL = /^Google email/u;

afterEach(() => {
	vi.restoreAllMocks();
	vi.resetAllMocks();
});

async function setup() {
	vi.spyOn(Route, "useLoaderData").mockReturnValue([
		{ id, name: "Alex", email: "alex@example.com", isYou: true },
	]);
	const PeoplePage = Route.options.component;
	if (!PeoplePage) {
		throw new Error("The people route has no component");
	}
	renderWithRouter(<PeoplePage />);
	await screen.findByRole("heading", { name: "People" });
}

function click(name: string) {
	fireEvent.click(screen.getByRole("button", { name }));
}

function fill(label: string | RegExp, value: string) {
	fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

test("adds a person and closes the form", async () => {
	await setup();
	click("Add person");
	fill("Name", "Robin");
	click("Save");

	await waitFor(() =>
		expect(createPersonFn).toHaveBeenCalledExactlyOnceWith({
			data: { name: "Robin", email: "" },
		})
	);
	await waitFor(() =>
		expect(screen.queryByLabelText("Name")).not.toBeInTheDocument()
	);
});

test("edits a person", async () => {
	await setup();
	click("Edit Alex");
	fill(EMAIL, "");
	click("Save");

	await waitFor(() =>
		expect(updatePersonFn).toHaveBeenCalledExactlyOnceWith({
			data: { id, name: "Alex", email: "" },
		})
	);
});

test("removes a person only after confirmation and shows a refusal", async () => {
	vi.mocked(deletePersonFn).mockRejectedValue(
		new ShelfError("CONFLICT", "This person still has documents")
	);
	await setup();
	click("Edit Alex");
	vi.mocked(confirmAction).mockReturnValueOnce(false);
	click("Remove person");
	await waitFor(() =>
		expect(screen.getByRole("button", { name: "Remove person" })).toBeEnabled()
	);
	expect(deletePersonFn).not.toHaveBeenCalled();

	vi.mocked(confirmAction).mockReturnValueOnce(true);
	click("Remove person");
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"This person still has documents"
	);
	expect(deletePersonFn).toHaveBeenCalledExactlyOnceWith({ data: { id } });
});
