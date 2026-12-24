import { z } from "zod";

// Input rules shared by the server functions.

export const requiredText = z.string().trim().min(1);

// Form fields send "" when left empty; store those as null.
export const optionalText = z
	.string()
	.nullish()
	.transform((value) => {
		const trimmed = value?.trim();
		return trimmed ? trimmed : null;
	});

export const id = z.object({ id: z.uuid() });
