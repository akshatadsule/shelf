import type { FormEvent } from "react";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";

export interface NewVersion {
	driveFile: string;
	effectiveFrom: string;
	expiresOn: string;
	notes: string;
}

interface AddVersionFormProps {
	// True when the type keeps one file per document and it already has one.
	blocked: boolean;
	onAdd: (version: NewVersion) => Promise<unknown>;
}

export function AddVersionForm({ blocked, onAdd }: AddVersionFormProps) {
	const { error, pending, run } = useAction();

	if (blocked) {
		return (
			<p>
				This type keeps one file per document. Edit or delete the existing
				version instead.
			</p>
		);
	}

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const data = new FormData(form);
		const text = (name: string) => String(data.get(name) ?? "");
		const added = await run(() =>
			onAdd({
				driveFile: text("driveFile"),
				effectiveFrom: text("effectiveFrom"),
				expiresOn: text("expiresOn"),
				notes: text("notes"),
			})
		);
		if (added) {
			form.reset();
		}
	}

	return (
		<form className="flex flex-col gap-2" onSubmit={handleSubmit}>
			<label className="flex flex-col">
				Drive link or file ID
				<input className="border p-1" name="driveFile" required />
			</label>
			<label className="flex flex-col">
				Effective from
				<input className="border p-1" name="effectiveFrom" type="date" />
			</label>
			<label className="flex flex-col">
				Expires on
				<input className="border p-1" name="expiresOn" type="date" />
			</label>
			<label className="flex flex-col">
				Notes
				<input className="border p-1" name="notes" />
			</label>
			<div>
				<button className="border px-2" disabled={pending} type="submit">
					Add version
				</button>
			</div>
			<FormError error={error} />
		</form>
	);
}
