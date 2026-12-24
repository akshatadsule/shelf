import { z } from "zod";

const emailList = z
	.string()
	.transform((value) =>
		value
			.split(",")
			.map((email) => email.trim().toLowerCase())
			.filter(Boolean)
	)
	.pipe(z.array(z.email()).min(1));

const schema = z.object({
	DATABASE_URL: z.url(),
	BETTER_AUTH_SECRET: z.string().min(32),
	BETTER_AUTH_URL: z.url(),
	GOOGLE_CLIENT_ID: z.string().min(1),
	GOOGLE_CLIENT_SECRET: z.string().min(1),
	ALLOWED_EMAILS: emailList,
});

// Validation errors name the missing or invalid variables, never their values.
const result = schema.safeParse(process.env);
if (!result.success) {
	const names = result.error.issues.map((issue) => issue.path.join("."));
	throw new Error(`Invalid environment variables: ${names.join(", ")}`);
}

export const env = result.data;
