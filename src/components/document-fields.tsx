import type { DocumentType } from "#/server/documents.server.ts";
import type { Person } from "#/server/people.server.ts";

export interface DocumentFieldValues {
	docType: string;
	issuer: string;
	personId: string;
	tags: string[];
	title: string;
}

interface DocumentFieldsProps {
	defaults?: {
		docType: string;
		issuer: string | null;
		personId: string | null;
		tags: string[];
		title: string;
	};
	people: Person[];
	types: DocumentType[];
}

// The title, type, person, issuer and tags inputs shared by the create and edit
// forms. Uncontrolled: read the values with readDocumentFields on submit.
export function DocumentFields({
	defaults,
	people,
	types,
}: DocumentFieldsProps) {
	return (
		<>
			<label className="flex flex-col">
				Title
				<input
					className="border p-1"
					defaultValue={defaults?.title}
					name="title"
					required
				/>
			</label>
			<label className="flex flex-col">
				Type
				<select
					className="border p-1"
					defaultValue={defaults?.docType ?? ""}
					name="docType"
					required
				>
					<option disabled value="">
						Choose a type
					</option>
					{types.map((type) => (
						<option key={type.key} value={type.key}>
							{type.label}
						</option>
					))}
				</select>
			</label>
			<label className="flex flex-col">
				Person
				<select
					className="border p-1"
					defaultValue={defaults?.personId ?? ""}
					name="personId"
				>
					<option value="">Household</option>
					{people.map((person) => (
						<option key={person.id} value={person.id}>
							{person.name}
						</option>
					))}
				</select>
			</label>
			<label className="flex flex-col">
				Issuer
				<input
					className="border p-1"
					defaultValue={defaults?.issuer ?? ""}
					name="issuer"
				/>
			</label>
			<label className="flex flex-col">
				Tags (comma-separated)
				<input
					className="border p-1"
					defaultValue={defaults?.tags.join(", ") ?? ""}
					name="tags"
				/>
			</label>
		</>
	);
}

export function readDocumentFields(form: HTMLFormElement): DocumentFieldValues {
	const data = new FormData(form);
	const text = (name: string) => String(data.get(name) ?? "");
	return {
		title: text("title"),
		docType: text("docType"),
		personId: text("personId"),
		issuer: text("issuer"),
		tags: text("tags")
			.split(",")
			.map((tag) => tag.trim())
			.filter(Boolean),
	};
}
