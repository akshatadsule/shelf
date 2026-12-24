import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { useState } from "react";
import { confirmAction } from "#/components/confirm-action.ts";
import { FormError } from "#/components/form-error.tsx";
import { useAction } from "#/components/use-action.ts";
import {
	createPersonFn,
	deletePersonFn,
	listPeopleFn,
	updatePersonFn,
} from "#/server/people.functions.ts";
import type { Person } from "#/server/people.server.ts";

export const Route = createFileRoute("/_authed/people")({
	loader: () => listPeopleFn(),
	component: PeoplePage,
});

function PeoplePage() {
	const people = Route.useLoaderData();

	return (
		<div className="flex flex-col gap-6">
			<h1 className="text-2xl font-bold">People</h1>
			{people.length === 0 ? (
				<p>No people yet.</p>
			) : (
				<ul>
					{people.map((person) => (
						<PersonRow key={person.id} person={person} />
					))}
				</ul>
			)}
			<NewPersonForm />
		</div>
	);
}

function PersonFields({ person }: { person?: Person }) {
	return (
		<>
			<label className="flex flex-col">
				Name
				<input
					className="border p-1"
					defaultValue={person?.name}
					name="name"
					required
				/>
			</label>
			<label className="flex flex-col">
				Sign-in email (optional)
				<input
					className="border p-1"
					defaultValue={person?.email ?? ""}
					name="email"
					type="email"
				/>
			</label>
		</>
	);
}

function readPersonFields(form: HTMLFormElement) {
	const data = new FormData(form);
	return {
		name: String(data.get("name") ?? ""),
		email: String(data.get("email") ?? ""),
	};
}

function PersonRow({ person }: { person: Person }) {
	const router = useRouter();
	const updatePerson = useServerFn(updatePersonFn);
	const deletePerson = useServerFn(deletePersonFn);
	const [editing, setEditing] = useState(false);
	const { error, pending, run } = useAction();

	async function handleSave(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const fields = readPersonFields(event.currentTarget);
		const saved = await run(async () => {
			await updatePerson({ data: { id: person.id, ...fields } });
			await router.invalidate();
		});
		if (saved) {
			setEditing(false);
		}
	}

	async function handleDelete() {
		if (!confirmAction(`Remove ${person.name} from the list of people?`)) {
			return;
		}
		await run(async () => {
			await deletePerson({ data: { id: person.id } });
			await router.invalidate();
		});
	}

	if (editing) {
		return (
			<li className="border-t py-2">
				<form className="flex flex-wrap items-end gap-2" onSubmit={handleSave}>
					<PersonFields person={person} />
					<button className="border px-2" disabled={pending} type="submit">
						Save
					</button>
					<button
						className="border px-2"
						onClick={() => setEditing(false)}
						type="button"
					>
						Cancel
					</button>
				</form>
				<FormError error={error} />
			</li>
		);
	}

	return (
		<li className="border-t py-2">
			<div className="flex flex-wrap items-center gap-2">
				<span className="mr-auto">
					{person.name}
					{person.isYou ? " (you)" : ""}
					{person.email ? ` - ${person.email}` : ""}
				</span>
				<button
					className="border px-2"
					onClick={() => setEditing(true)}
					type="button"
				>
					Edit
				</button>
				<button
					className="border px-2"
					disabled={pending}
					onClick={handleDelete}
					type="button"
				>
					Delete
				</button>
			</div>
			<FormError error={error} />
		</li>
	);
}

function NewPersonForm() {
	const router = useRouter();
	const createPerson = useServerFn(createPersonFn);
	const { error, pending, run } = useAction();

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const created = await run(async () => {
			await createPerson({ data: readPersonFields(form) });
			await router.invalidate();
		});
		if (created) {
			form.reset();
		}
	}

	return (
		<section className="flex flex-col gap-2">
			<h2 className="text-xl font-bold">Add a person</h2>
			<form className="flex max-w-md flex-col gap-2" onSubmit={handleSubmit}>
				<PersonFields />
				<div>
					<button className="border px-2" disabled={pending} type="submit">
						Add person
					</button>
				</div>
				<FormError error={error} />
			</form>
		</section>
	);
}
