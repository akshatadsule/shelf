import { createSerializationAdapter } from "@tanstack/react-router";
import { createCsrfMiddleware, createStart } from "@tanstack/react-start";
import type { ShelfErrorCode } from "#/server/errors.ts";
import { ShelfError } from "#/server/errors.ts";

// Start serializes thrown errors as a plain Error with only the message. This
// adapter keeps a ShelfError's code (and existingDocumentId) across the server
// function boundary, so the client receives a real ShelfError.
const shelfErrorAdapter = createSerializationAdapter({
	key: "shelf-error",
	test: (value): value is ShelfError => value instanceof ShelfError,
	toSerializable: (error) => ({
		code: error.code,
		message: error.message,
		existingDocumentId: error.existingDocumentId ?? null,
	}),
	fromSerializable: (value: {
		code: ShelfErrorCode;
		message: string;
		existingDocumentId: string | null;
	}) =>
		new ShelfError(value.code, value.message, {
			existingDocumentId: value.existingDocumentId ?? undefined,
		}),
});

// Server functions are same-origin RPC endpoints; refuse cross-site calls.
const csrfMiddleware = createCsrfMiddleware({
	filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
	requestMiddleware: [csrfMiddleware],
	serializationAdapters: [shelfErrorAdapter],
}));
