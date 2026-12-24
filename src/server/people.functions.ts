import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "./auth-middleware.ts";
import { db } from "./db.server.ts";
import {
	createPerson,
	deletePerson,
	listPeople,
	updatePerson,
} from "./people.server.ts";
import { id, optionalText, requiredText } from "./validators.ts";

const personFields = z.object({
	name: requiredText,
	email: optionalText.pipe(z.email().nullable()),
});

export const listPeopleFn = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(({ context }) => listPeople(db, context.user.email));

export const createPersonFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(personFields)
	.handler(({ data }) => createPerson(db, data));

export const updatePersonFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(personFields.extend(id.shape))
	.handler(({ data: { id: personId, ...fields } }) =>
		updatePerson(db, personId, fields)
	);

export const deletePersonFn = createServerFn({ method: "POST" })
	.middleware([authMiddleware])
	.validator(id)
	.handler(({ data }) => deletePerson(db, data.id));
