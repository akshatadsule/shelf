import { Link } from "@tanstack/react-router";

export function BackLink() {
	return (
		<Link className="text-soft text-sm hover:underline" to="/">
			← All documents
		</Link>
	);
}
