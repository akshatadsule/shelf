// Asks before a destructive action. A browser confirm is enough for now.
export function confirmAction(message: string): boolean {
	// biome-ignore lint/suspicious/noAlert: deliberate until there is a dialog.
	return window.confirm(message);
}
