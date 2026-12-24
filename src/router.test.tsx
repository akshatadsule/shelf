import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { confirmAction } from "#/components/confirm-action.ts";
import { getRouter } from "#/router.tsx";
import {
	createDocumentFn,
	deleteDocumentFn,
	getDocumentFn,
	listDocumentsFn,
	listDocumentTypesFn,
} from "#/server/documents.functions.ts";
import type { DocumentSummary } from "#/server/documents.server.ts";
import { listPeopleFn } from "#/server/people.functions.ts";
import { getCurrentUserFn } from "#/server/session.functions.ts";
import { sampleDocument } from "#/test/sample-document.ts";

vi.mock("@tanstack/react-start", () => ({
	useServerFn: (fn: unknown) => fn,
}));
vi.mock("@tanstack/react-devtools", () => ({ TanStackDevtools: () => null }));
vi.mock("#/server/auth.server.ts", () => ({ auth: {} }));
vi.mock("#/lib/auth-client.ts", () => ({ authClient: {} }));
vi.mock("#/components/confirm-action.ts", () => ({ confirmAction: vi.fn() }));
vi.mock("#/server/session.functions.ts", () => ({ getCurrentUserFn: vi.fn() }));
vi.mock("#/server/people.functions.ts", () => ({
	createPersonFn: vi.fn(),
	deletePersonFn: vi.fn(),
	listPeopleFn: vi.fn(),
	updatePersonFn: vi.fn(),
}));
vi.mock("#/server/documents.functions.ts", () => ({
	addVersionFn: vi.fn(),
	createDocumentFn: vi.fn(),
	createDocumentTypeFn: vi.fn(),
	deleteDocumentFn: vi.fn(),
	deleteDocumentTypeFn: vi.fn(),
	deleteVersionFn: vi.fn(),
	getDocumentFn: vi.fn(),
	listDocumentsFn: vi.fn(),
	listDocumentTypesFn: vi.fn(),
	updateDocumentFn: vi.fn(),
	updateDocumentTypeFn: vi.fn(),
	updateVersionFn: vi.fn(),
}));

const passport = sampleDocument();
const licence = sampleDocument({
	id: "00000000-0000-4000-8000-000000000009",
	title: "Sample licence",
});
const PASSPORT = /^Sample passport/u;
const LICENCE = /^Sample licence/u;
const ADD = /^Add document/u;
const BACK = /All documents/u;

// What the made-up server holds.
let saved: DocumentSummary[];

beforeEach(() => {
	saved = [passport];
	vi.spyOn(window, "scrollTo").mockReturnValue(undefined);
	vi.mocked(getCurrentUserFn).mockResolvedValue({ email: "a@example.com" });
	vi.mocked(listPeopleFn).mockResolvedValue([]);
	vi.mocked(listDocumentTypesFn).mockResolvedValue([
		{ key: "passport", label: "Passport", replaces: true, defaultTags: [] },
		{ key: "licence", label: "Licence", replaces: true, defaultTags: [] },
	]);
	vi.mocked(listDocumentsFn).mockImplementation(async () => [...saved]);
	vi.mocked(getDocumentFn).mockImplementation(({ data }) => {
		const found = saved.find(({ id }) => id === data.id);
		return found
			? Promise.resolve({
					...found,
					currentVersionId: null,
					docTypeReplaces: true,
					versions: [],
				})
			: Promise.reject(new Error("No such document"));
	});
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.resetAllMocks();
});

function renderApp(path: string) {
	const router = getRouter();
	router.update({ history: createMemoryHistory({ initialEntries: [path] }) });
	render(<RouterProvider router={router} />);
	return router;
}

async function openApp() {
	const router = renderApp("/");
	await screen.findByRole("link", { name: PASSPORT });
	return router;
}

// Rests on a link for longer than the preload delay.
async function hover(name: RegExp, ms = 200) {
	const link = screen.getByRole("link", { name });
	fireEvent.mouseEnter(link);
	await wait(ms);
	fireEvent.mouseLeave(link);
}

function wait(ms: number) {
	return act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
}

function follow(name: RegExp) {
	fireEvent.click(screen.getByRole("link", { name }));
}

// Holds back the next answer from a server function until release() is called.
function holdNext(fn: typeof listDocumentsFn | typeof getDocumentFn) {
	const mock = vi.mocked(fn as typeof listDocumentsFn);
	const answer = mock.getMockImplementation();
	if (!answer) {
		throw new Error("The server function has no made-up answer");
	}
	const gate = new EventTarget();
	const opened = new Promise((resolve) => {
		gate.addEventListener("open", resolve, { once: true });
	});
	mock.mockImplementationOnce(async (...args) => {
		await opened;
		return answer(...args);
	});
	return () => {
		gate.dispatchEvent(new Event("open"));
		return wait(0);
	};
}

// Hides the tab, lets time pass and shows it again.
async function leaveTab(ms: number) {
	const visibility = vi.spyOn(document, "visibilityState", "get");
	visibility.mockReturnValue("hidden");
	fireEvent(document, new Event("visibilitychange"));
	const now = Date.now();
	vi.spyOn(Date, "now").mockReturnValue(now + ms);
	visibility.mockReturnValue("visible");
	fireEvent(document, new Event("visibilitychange"));
	await wait(20);
}

test("preloads on a deliberate hover, once", async () => {
	await openApp();
	await hover(PASSPORT, 50);
	await wait(200);
	expect(getDocumentFn).not.toHaveBeenCalled();

	await hover(PASSPORT);
	await hover(PASSPORT);
	expect(getDocumentFn).toHaveBeenCalledOnce();
});

test("opens a preloaded document at once, then shows what changed", async () => {
	await openApp();
	await hover(PASSPORT);
	saved = [{ ...passport, title: "Renamed passport" }];
	const release = holdNext(getDocumentFn);
	follow(PASSPORT);

	expect(
		await screen.findByRole("heading", { name: "Sample passport" })
	).toBeVisible();
	await release();
	expect(
		await screen.findByRole("heading", { name: "Renamed passport" })
	).toBeVisible();
});

test.each([
	{ from: "/types", to: "/", fn: listDocumentsFn },
	{ from: "/", to: "/people", fn: listPeopleFn },
	{ from: "/", to: "/types", fn: listDocumentTypesFn },
	{ from: "/", to: "/documents/new", fn: listDocumentTypesFn },
])("checks for changes when opening a preloaded $to", async (page) => {
	const router = renderApp(page.from);
	await screen.findByRole("main");
	await act(() => router.preloadRoute({ to: page.to }));
	vi.mocked(page.fn).mockClear();

	await act(() => router.preloadRoute({ to: page.to }));
	expect(page.fn).not.toHaveBeenCalled();
	await act(() => router.navigate({ to: page.to }));
	expect(page.fn).toHaveBeenCalledOnce();
});

test("checks for changes when going from one document to another", async () => {
	saved = [passport, licence];
	const router = await openApp();
	await hover(LICENCE);
	follow(PASSPORT);
	await screen.findByRole("heading", { name: "Sample passport" });
	saved = [passport, { ...licence, title: "Renamed licence" }];
	await act(() =>
		router.navigate({
			to: "/documents/$documentId",
			params: { documentId: licence.id },
		})
	);

	expect(
		await screen.findByRole("heading", { name: "Renamed licence" })
	).toBeVisible();
});

test("never shows the old list after deleting a document", async () => {
	saved = [passport, licence];
	vi.mocked(confirmAction).mockReturnValue(true);
	vi.mocked(deleteDocumentFn).mockImplementation(({ data }) => {
		saved = saved.filter(({ id }) => id !== data.id);
		return Promise.resolve();
	});
	await openApp();
	follow(PASSPORT);
	await screen.findByRole("heading", { name: "Sample passport" });
	const release = holdNext(listDocumentsFn);
	fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
	fireEvent.click(screen.getByRole("button", { name: "Delete document" }));
	await waitFor(() => expect(listDocumentsFn).toHaveBeenCalledTimes(2));
	await wait(20);
	expect(screen.queryByRole("link", { name: PASSPORT })).toBeNull();

	await release();
	expect(await screen.findByRole("link", { name: LICENCE })).toBeVisible();
	expect(screen.queryByRole("link", { name: PASSPORT })).toBeNull();
});

test("never shows the old list after adding a document", async () => {
	vi.mocked(createDocumentFn).mockImplementation(() => {
		saved = [passport, licence];
		return Promise.resolve({ id: licence.id });
	});
	await openApp();
	follow(ADD);
	fireEvent.change(await screen.findByLabelText("Drive link"), {
		target: { value: "https://drive.google.com/file/d/fake-new-file-1/view" },
	});
	fireEvent.click(screen.getByLabelText("Household"));
	fireEvent.change(screen.getByLabelText("What is it?"), {
		target: { value: "licence" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Save" }));
	await screen.findByRole("heading", { name: "Sample licence" });

	const release = holdNext(listDocumentsFn);
	follow(BACK);
	await wait(20);
	expect(screen.queryByRole("link", { name: PASSPORT })).toBeNull();
	await release();
	expect(await screen.findByRole("link", { name: LICENCE })).toBeVisible();
});

test("refreshes after a while in another tab, keeping a half-filled form", async () => {
	await openApp();
	follow(PASSPORT);
	await screen.findByRole("heading", { name: "Sample passport" });
	fireEvent.click(screen.getByRole("button", { name: "Edit details" }));
	fireEvent.change(screen.getByLabelText("Name"), {
		target: { value: "Half-typed" },
	});
	saved = [{ ...passport, title: "Renamed passport" }];

	await leaveTab(5000);
	expect(getDocumentFn).toHaveBeenCalledOnce();

	await leaveTab(2 * 60_000);
	expect(
		await screen.findByRole("heading", { name: "Renamed passport" })
	).toBeVisible();
	expect(screen.getByLabelText("Name")).toHaveValue("Half-typed");
});

test("keeps the page when the network is down on return", async () => {
	await openApp();
	vi.mocked(getCurrentUserFn).mockRejectedValue(new Error("offline"));
	await leaveTab(2 * 60_000);

	expect(screen.getByRole("link", { name: PASSPORT })).toBeVisible();
	expect(listDocumentsFn).toHaveBeenCalledOnce();
});
