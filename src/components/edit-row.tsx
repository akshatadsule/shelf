import type { ReactNode } from "react";

interface EditRowProps {
	// The edit form, shown under the row while it is open.
	children: ReactNode;
	detail?: string | null;
	name: string;
	onEdit: () => void;
	open: boolean;
	// Shown after the name, such as "(you)".
	suffix?: string;
}

export function EditRow({
	children,
	detail,
	name,
	onEdit,
	open,
	suffix,
}: EditRowProps) {
	return (
		<li className="border-line border-t py-2.5">
			<div className="flex items-center gap-3.5">
				<div className="min-w-0 flex-1 wrap-anywhere">
					<p className="font-medium">
						{name}
						{suffix ? (
							<span className="text-soft font-normal"> {suffix}</span>
						) : null}
					</p>
					{detail ? <p className="text-soft text-sm">{detail}</p> : null}
				</div>
				<button
					aria-expanded={open}
					aria-label={`Edit ${name}`}
					className="btn"
					onClick={onEdit}
					type="button"
				>
					Edit
				</button>
			</div>
			{open ? <div className="mt-3 mb-2">{children}</div> : null}
		</li>
	);
}
