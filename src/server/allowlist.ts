export function isAllowedEmail(
	email: string | null | undefined,
	allowed: readonly string[]
): boolean {
	if (!email) {
		return false;
	}
	return allowed.includes(email.trim().toLowerCase());
}
