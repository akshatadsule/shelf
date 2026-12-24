import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { DOCUMENT_TYPE_KEY } from "#/lib/document-types.ts";
import { parseDriveFileId } from "#/lib/drive-link.ts";
import { authMiddleware } from "./auth-middleware.ts";
import { db } from "./db.server.ts";
import type { VersionInput } from "./documents.server.ts";
import {
	addVersion,
	createDocumentType,
	createDocumentWithFile,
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
import { id, optionalText, requiredText } from "./validators.ts";

// Server functions for the catalog. Safe to import from routes: the build
// replaces each handler with an RPC call in the browser bundle.

const DATE = /^\d{4}-\d{2}-\d{2}$/u;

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
	defaultTags: tags,
});

const documentFields = z.object({
	title: requiredText,
	docType: requiredText,
	// Empty means the whole household.
	personId: optionalText.pipe(z.uuid().nullable()),
	issuer: optionalText,
	tags,
});

const versionDates = z.object({
	effectiveFrom: optionalDate,
	expiresOn: optionalDate,
	notes: optionalText,
});

const newVersion = versionDates.extend({
	// A pasted Drive link or a bare file ID.
	driveFile: z.string(),
});

function toVersionInput({
	driveFile,
	effectiveFrom,
	expiresOn,
	notes,
}: z.output<typeof newVersion>): VersionInput {
	const driveFileId = parseDriveFileId(driveFile);
	if (!driveFileId) {
		throw new ShelfError(
			"INVALID",
			"Paste a Google Drive file link or file ID"
		);
	}
	return { driveFileId, effectiveFrom, expiresOn, notes };
}

// Document types

export const listDocumentTypesFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(() => listDocumentTypes(db));

export const createDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(documentType)
	.handler(({ data }) => createDocumentType(db, data));

export const updateDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(documentType)
	.handler(({ data }) =>
		updateDocumentType(db, data.key, {
			label: data.label,
			replaces: data.replaces,
			defaultTags: data.defaultTags,
		})
	);

export const deleteDocumentTypeFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(z.object({ key: z.string().trim().min(1) }))
	.handler(({ data }) => deleteDocumentType(db, data.key));

// Documents

export const listDocumentsFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(({ context }) => listDocuments(db, context.user.email));

export const getDocumentFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator(id)
	.handler(({ data, context }) => getDocument(db, context.user.email, data.id));

export const createDocumentFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(
		documentFields.extend({
			// A type to create along with the document.
			newType: documentType.optional(),
			version: newVersion,
		})
	)
	.handler(({ data: { newType, version, ...fields }, context }) =>
		createDocumentWithFile(
			db,
			context.user.email,
			fields,
			toVersionInput(version),
			newType
		)
	);

export const updateDocumentFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(documentFields.extend(id.shape))
	.handler(({ data: { id: documentId, ...fields }, context }) =>
		updateDocument(db, context.user.email, documentId, fields)
	);

export const deleteDocumentFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(id)
	.handler(({ data, context }) =>
		deleteDocument(db, context.user.email, data.id)
	);

// Versions

export const addVersionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(newVersion.extend({ documentId: z.uuid() }))
	.handler(({ data, context }) =>
		addVersion(db, context.user.email, data.documentId, toVersionInput(data))
	);

export const updateVersionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(versionDates.extend(id.shape))
	.handler(({ data: { id: versionId, ...fields }, context }) =>
		updateVersion(db, context.user.email, versionId, fields)
	);

export const deleteVersionFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(id)
	.handler(({ data, context }) =>
		deleteVersion(db, context.user.email, data.id)
	);
