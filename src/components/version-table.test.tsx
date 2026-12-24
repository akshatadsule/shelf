import { render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { VersionTable } from "#/components/version-table.tsx";
import type { Version } from "#/server/documents.server.ts";

const newer: Version = {
	id: "00000000-0000-4000-8000-00000000000b",
	driveFileId: "fakeNewerFileId123",
	effectiveFrom: "2024-01-01",
	expiresOn: "2025-01-01",
	notes: null,
	addedBy: "someone@example.com",
	addedAt: "2024-01-02T10:00:00.000Z",
};

const older: Version = {
	...newer,
	id: "00000000-0000-4000-8000-00000000000a",
	driveFileId: "fakeOlderFileId123",
	effectiveFrom: "2020-01-01",
	expiresOn: null,
};

function renderTable(isExpired: boolean) {
	render(
		<VersionTable
			currentVersionId={newer.id}
			isExpired={isExpired}
			onDelete={vi.fn()}
			onUpdate={vi.fn()}
			versions={[newer, older]}
		/>
	);
	const [, newerRow, olderRow] = screen.getAllByRole("row");
	if (!(newerRow && olderRow)) {
		throw new Error("Expected two version rows");
	}
	return { newerRow, olderRow };
}

test("marks only the current version as current", () => {
	const { newerRow, olderRow } = renderTable(false);

	expect(within(newerRow).getByText("Current")).toBeInTheDocument();
	expect(within(olderRow).queryByText("Current")).not.toBeInTheDocument();
	expect(within(olderRow).queryByText("Expired")).not.toBeInTheDocument();
});

test("marks an expired current version as expired", () => {
	const { newerRow } = renderTable(true);

	expect(within(newerRow).getByText("Expired")).toBeInTheDocument();
	expect(within(newerRow).queryByText("Current")).not.toBeInTheDocument();
});

test("links each version to Drive", () => {
	const { olderRow } = renderTable(false);

	const link = within(olderRow).getByRole("link", { name: "Open in Drive" });
	expect(link).toHaveAttribute(
		"href",
		"https://drive.google.com/file/d/fakeOlderFileId123/view"
	);
	expect(link).toHaveAttribute("rel", "noreferrer");
});
