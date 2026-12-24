const format = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeZone: "UTC",
});

// Formats a YYYY-MM-DD date the same way on the server and in the browser.
export function formatDate(date: string): string {
	return format.format(new Date(`${date}T00:00:00Z`));
}
