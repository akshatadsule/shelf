export interface VersionFieldValues {
	driveFile: string;
	effectiveFrom: string;
	expiresOn: string;
	notes: string;
}

// The Drive link, dates and notes inputs shared by the new document and add
// version forms. Uncontrolled: read the values with readVersionFields.
export function VersionFields({ driveFile }: { driveFile?: string }) {
	return (
		<>
			<label className="flex flex-col">
				Drive link or file ID
				<input
					className="border p-1"
					defaultValue={driveFile}
					name="driveFile"
					required
				/>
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
		</>
	);
}

export function readVersionFields(form: HTMLFormElement): VersionFieldValues {
	const data = new FormData(form);
	const text = (name: string) => String(data.get(name) ?? "");
	return {
		driveFile: text("driveFile"),
		effectiveFrom: text("effectiveFrom"),
		expiresOn: text("expiresOn"),
		notes: text("notes"),
	};
}
