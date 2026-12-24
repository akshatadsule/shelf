import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DOCUMENT_TYPE_KEY } from "#/lib/document-types.ts";
import { parseDriveFileId } from "#/lib/drive-link.ts";
import { db } from "./db.server.ts";
import {
	addVersion,
	createDocument,
	createDocumentType,
	deleteDocument,
	deleteDocumentType,
	deleteVersion,
	getDocument,
	listDocuments,
	listDocumentTypes,
	updateDocument,
	updateDocumentType,
	updateVersion,
} from "./documents.server.ts";
import { ShelfError } from "./errors.ts";
import { familyMiddleware } from "./family-middleware.ts";

// Server functions for the catalog. Safe to import from routes: the build
// replaces each handler with an RPC call in the browser bundle.

const DATE = /^\d{4}-\d{2}-\d{2}$/u;

const requiredText = z.string().trim().min(1);

// Form fields send "" when left empty; store those as null.
const optionalText = z
	.string()
	.nullish()
	.transform((value) => {
		const trimmed = value?.trim();
		return trimmed ? trimmed : null;
	});

const optionalDate = optionalText.refine(
	(value) => value === null || (DATE.test(value) && isRealDate(value)),
	{ message: "Use a YYYY-MM-DD date" }
);

const tags = z
	.array(z.string())
	.default([])
	.transform((values) => [
		...new Set(values.map((tag) => tag.trim()).filter(Boolean)),
	]);

const id = z.object({ id: z.uuid() });

function isRealDate(value: string) {
	const date = new Date(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
	);
}

const documentType = z.object({
	key: z.string().trim().regex(DOCUMENT_TYPE_KEY),
	label: requiredText,
	replaces: z.boolean(),
});

const documentFields = z.object({
	title: requiredText,
	docType: requiredText,
	person: optionalText,
	issuer: optionalText,
	tags,
});

const versionDates = z.object({
	effectiveFrom: optionalDate,
	expiresOn: optionalDate,
	notes: optionalText,
});

// Document types

export const listDocumentTypesFn = createServerFn({ method: "GET" })
	.middleware([familyMiddleware])
	.handler(() => listDocumentTypes(db));

export const createDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(documentType)
	.handler(({ data }) => createDocumentType(db, data));

export const updateDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(documentType)
	.handler(({ data }) =>
		updateDocumentType(db, data.key, {
			label: data.label,
			replaces: data.replaces,
		})
	);

export const deleteDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(z.object({ key: z.string().trim().min(1) }))
	.handler(({ data }) => deleteDocumentType(db, data.key));

// Documents

export const listDocumentsFn = createServerFn({ method: "GET" })
	.middleware([familyMiddleware])
	.handler(({ context }) => listDocuments(db, context.user.email));

export const getDocumentFn = createServerFn({ method: "GET" })
	.middleware([familyMiddleware])
	.validator(id)
	.handler(({ data, context }) => getDocument(db, context.user.email, data.id));

export const createDocumentFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(documentFields)
	.handler(({ data, context }) => createDocument(db, context.user.email, data));

export const updateDocumentFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(documentFields.extend(id.shape))
	.handler(({ data: { id: documentId, ...fields }, context }) =>
		updateDocument(db, context.user.email, documentId, fields)
	);

export const deleteDocumentFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(id)
	.handler(({ data, context }) =>
		deleteDocument(db, context.user.email, data.id)
	);

// Versions

export const addVersionFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(
		versionDates.extend({
			documentId: z.uuid(),
			// A pasted Drive link or a bare file ID.
			driveFile: z.string(),
		})
	)
	.handler(({ data, context }) => {
		const driveFileId = parseDriveFileId(data.driveFile);
		if (!driveFileId) {
			throw new ShelfError(
				"INVALID",
				"Paste a Google Drive file link or file ID"
			);
		}
		return addVersion(db, context.user.email, data.documentId, {
			driveFileId,
			effectiveFrom: data.effectiveFrom,
			expiresOn: data.expiresOn,
			notes: data.notes,
		});
	});

export const updateVersionFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(versionDates.extend(id.shape))
	.handler(({ data: { id: versionId, ...fields }, context }) =>
		updateVersion(db, context.user.email, versionId, fields)
	);

export const deleteVersionFn = createServerFn({ method: "POST" })
	.middleware([familyMiddleware])
	.validator(id)
	.handler(({ data, context }) =>
		deleteVersion(db, context.user.email, data.id)
	);
