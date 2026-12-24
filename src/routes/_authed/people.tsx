import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { FormEvent } from "react";
import { useState } from "react";
import { BackLink } from "#/components/back-link.tsx";
import { confirmAction } from "#/components/confirm-action.ts";
import { EditRow } from "#/components/edit-row.tsx";
import { FormError } from "#/components/form-error.tsx";
import { Field, FormButtons } from "#/components/form-fields.tsx";
import { useAction } from "#/components/use-action.ts";
import { checkOnVisit } from "#/lib/check-on-visit.ts";
import {
	createPersonFn,
	deletePersonFn,
	listPeopleFn,
	updatePersonFn,
} from "#/server/people.functions.ts";
import type { Person } from "#/server/people.server.ts";

export const Route = createFileRoute("/_authed/people")({
	shouldReload: checkOnVisit,
	loader: () => listPeopleFn(),
	component: PeoplePage,
});

function PeoplePage() {
	const people = Route.useLoaderData();
	const router = useRouter();
	const createPerson = useServerFn(createPersonFn);
	const updatePerson = useServerFn(updatePersonFn);
	const deletePerson = useServerFn(deletePersonFn);
	// The one open form: "add" or a person's id.
	const [open, setOpen] = useState<string | null>(null);
	const close = () => setOpen(null);
	const toggle = (form: string) => setOpen(open === form ? null : form);

	async function refresh() {
		await router.invalidate();
		close();
	}

	return (
		<>
			<BackLink />
			<div className="mt-3 flex items-center gap-3">
				<h1 className="mr-auto text-2xl font-semibold">People</h1>
				<button
					aria-expanded={open === "add"}
					className="btn"
					onClick={() => toggle("add")}
					type="button"
				>
					Add person
				</button>
			</div>
			<p className="text-soft mt-1 mb-5">
				Everyone whose documents are kept in Shelf.
			</p>
			{open === "add" ? (
				<div className="mb-7">
					<PersonForm
						onCancel={close}
						onSave={async (fields) => {
							await createPerson({ data: fields });
							await refresh();
						}}
					/>
				</div>
			) : null}
			{people.length === 0 ? <p>No people yet.</p> : null}
			<ul>
				{people.map((person) => (
					<EditRow
						detail={person.email}
						key={person.id}
						name={person.name}
						onEdit={() => toggle(person.id)}
						open={open === person.id}
						suffix={person.isYou ? "(you)" : undefined}
					>
						<PersonForm
							onCancel={close}
							onRemove={async () => {
								if (
									confirmAction(
										`Remove ${person.name} from the list of people?`
									)
								) {
									await deletePerson({ data: { id: person.id } });
									await refresh();
								}
							}}
							onSave={async (fields) => {
								await updatePerson({ data: { id: person.id, ...fields } });
								await refresh();
							}}
							person={person}
						/>
					</EditRow>
				))}
			</ul>
		</>
	);
}

interface PersonFormProps {
	onCancel: () => void;
	onRemove?: () => Promise<unknown>;
	onSave: (fields: { email: string; name: string }) => Promise<unknown>;
	person?: Person;
}

function PersonForm({ onCancel, onRemove, onSave, person }: PersonFormProps) {
	const { error, pending, run } = useAction();
	const [name, setName] = useState(person?.name ?? "");
	const [email, setEmail] = useState(person?.email ?? "");

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		await run(() => onSave({ name, email }));
	}

	return (
		<form className="flex max-w-lg flex-col gap-5" onSubmit={handleSubmit}>
			<Field label="Name">
				<input
					autoComplete="off"
					className="field"
					onChange={(event) => setName(event.target.value)}
					required
					value={name}
				/>
			</Field>
			<div>
				<Field label="Google email" optional>
					<input
						aria-describedby="email-hint"
						autoComplete="off"
						className="field"
						onChange={(event) => setEmail(event.target.value)}
						type="email"
						value={email}
					/>
				</Field>
				<p className="text-soft mt-1.5 text-sm" id="email-hint">
					Puts their own documents first when they sign in. It doesn’t give them
					access to Shelf.
				</p>
			</div>
			<FormError error={error} />
			<FormButtons
				onCancel={onCancel}
				onRemove={onRemove ? () => run(onRemove) : undefined}
				pending={pending}
				removeLabel="Remove person"
			/>
		</form>
	);
}
