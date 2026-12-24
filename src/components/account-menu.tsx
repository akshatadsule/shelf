import { Link } from "@tanstack/react-router";
import { useRef } from "react";

interface AccountMenuProps {
	email: string;
	onSignOut: () => void;
	signingOut: boolean;
}

const ITEM = "block w-full rounded-md px-3 py-2 text-left hover:bg-fill";

// A native popover, so the browser handles Escape and clicks outside.
export function AccountMenu({
	email,
	onSignOut,
	signingOut,
}: AccountMenuProps) {
	const menu = useRef<HTMLDivElement>(null);
	const close = () => menu.current?.hidePopover();

	return (
		<>
			<button
				aria-label="Account menu"
				className="bg-fill hover:bg-line size-10 cursor-pointer rounded-full font-semibold uppercase"
				popoverTarget="account-menu"
				type="button"
			>
				{email.slice(0, 1)}
			</button>
			<div
				className="border-line text-ink fixed inset-auto top-16 right-4 m-0 w-60 rounded-lg border bg-white p-1.5 shadow-lg supports-[position-area:bottom]:inset-auto supports-[position-area:bottom]:mt-2 supports-[position-area:bottom]:[position-area:bottom_span-left]"
				id="account-menu"
				popover="auto"
				ref={menu}
			>
				<p className="text-soft px-3 py-2 text-sm wrap-anywhere">{email}</p>
				<Link className={ITEM} onClick={close} to="/people">
					People
				</Link>
				<Link className={ITEM} onClick={close} to="/types">
					Document types
				</Link>
				<button
					className={`${ITEM} cursor-pointer`}
					disabled={signingOut}
					onClick={onSignOut}
					type="button"
				>
					Sign out
				</button>
			</div>
		</>
	);
}
