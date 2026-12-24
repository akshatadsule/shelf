import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { AddVersionForm } from "#/components/add-version-form.tsx";

const ONE_FILE_NOTE = /This type keeps one file per document/u;

test("explains why a one-file type can't take another version", () => {
	render(<AddVersionForm blocked onAdd={vi.fn()} />);

	expect(screen.getByText(ONE_FILE_NOTE)).toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: "Add version" })
	).not.toBeInTheDocument();
});

test("shows the form otherwise", () => {
	render(<AddVersionForm blocked={false} onAdd={vi.fn()} />);

	expect(
		screen.getByRole("button", { name: "Add version" })
	).toBeInTheDocument();
});
