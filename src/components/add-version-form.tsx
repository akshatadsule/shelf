import type { FormEvent } from "react";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import type { VersionFieldValues } from "#/components/version-fields.tsx";
import {
	readVersionFields,
	VersionFields,
} from "#/components/version-fields.tsx";

interface AddVersionFormProps {
	// True when the type keeps one file per document and it already has one.
	blocked: boolean;
	onAdd: (version: VersionFieldValues) => Promise<unknown>;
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
		const added = await run(() => onAdd(readVersionFields(form)));
		if (added) {
			form.reset();
		}
	}

	return (
		<form className="flex flex-col gap-2" onSubmit={handleSubmit}>
			<VersionFields />
			<div>
				<button className="border px-2" disabled={pending} type="submit">
					Add version
				</button>
			</div>
			<FormError error={error} />
		</form>
	);
}
