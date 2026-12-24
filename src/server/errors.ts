// Errors the server functions throw on purpose. Shared with the browser so the
// UI can branch on `code`. Messages are generic: never put titles, file IDs,
// names or other family details in them.
export type ShelfErrorCode = "NOT_FOUND" | "CONFLICT" | "INVALID";

export interface ShelfErrorOptions {
	// Set on a duplicate Drive file only when the viewer can see the document
	// that already has it.
	existingDocumentId?: string;
}

export class ShelfError extends Error {
	readonly code: ShelfErrorCode;
	readonly existingDocumentId?: string;

	constructor(
		code: ShelfErrorCode,
		message: string,
		options: ShelfErrorOptions = {}
	) {
		super(message);
		this.name = "ShelfError";
		this.code = code;
		if (options.existingDocumentId) {
			this.existingDocumentId = options.existingDocumentId;
		}
	}
}

export function isShelfError(error: unknown): error is ShelfError {
	return error instanceof ShelfError;
}
