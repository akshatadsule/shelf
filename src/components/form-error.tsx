import { Link } from "@tanstack/react-router";
import { isShelfError } from "#/server/errors.ts";

// Shows a server function error next to the form that caused it. Only
// ShelfError messages are shown as-is; they are written to be safe to display.
export function FormError({ error }: { error: unknown }) {
	if (!error) {
		return null;
	}
	if (!isShelfError(error)) {
		return (
			<p className="text-red-700" role="alert">
				Something went wrong. Try again.
			</p>
		);
	}
	return (
		<p className="text-red-700" role="alert">
			{error.message}
			{error.existingDocumentId ? (
				<>
					{" "}
					<Link
						className="underline"
						params={{ documentId: error.existingDocumentId }}
						to="/documents/$documentId"
					>
						Open that document
					</Link>
				</>
			) : null}
		</p>
	);
}
