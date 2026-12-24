import { useState } from "react";

// Runs one async action at a time and keeps its error for display.
export function useAction() {
	const [error, setError] = useState<unknown>(null);
	const [pending, setPending] = useState(false);

	async function run(action: () => Promise<unknown>): Promise<boolean> {
		setError(null);
		setPending(true);
		try {
			await action();
			return true;
		} catch (caught) {
			setError(caught);
			return false;
		} finally {
			setPending(false);
		}
	}

	return { error, pending, run };
}
