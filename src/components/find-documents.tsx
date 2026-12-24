import { Link, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";
import { DocumentRow } from "#/components/document-row.tsx";
import { needsRenewal } from "#/lib/document-status.ts";
import { driveFileUrl, parseDriveFileId } from "#/lib/drive-link.ts";
import { groupByPerson, searchDocuments } from "#/lib/find-documents.ts";
import type { DocumentSummary } from "#/server/documents.server.ts";
import type { Person } from "#/server/people.server.ts";

interface FindDocumentsProps {
	documents: DocumentSummary[];
	people: Person[];
	// A person's id, "household" or "renewal". Anything else shows everything.
	show: string | undefined;
}

export function FindDocuments({ documents, people, show }: FindDocumentsProps) {
	const navigate = useNavigate();
	const [query, setQuery] = useState("");

	if (documents.length === 0) {
		return (
			<div className="flex flex-col items-start gap-3 py-8">
				<h1 className="text-2xl font-semibold">No documents yet</h1>
				<p className="text-soft">
					Upload a file to Google Drive, then add its link here.
				</p>
				<Link className="btn btn-primary" to="/documents/new">
					Add your first document
				</Link>
			</div>
		);
	}

	const groups = groupByPerson(documents, people);
	const renewals = documents.filter(needsRenewal);
	const group = groups.find(({ id }) => id === show);
	const filter = show === "renewal" ? show : group?.id;
	const shown =
		filter === "renewal" ? renewals : (group?.documents ?? documents);

	const text = query.trim();
	// Only whole links count: a bare file ID looks like an ordinary word.
	const isLink = text.startsWith("https://");
	const yourId = people.find((person) => person.isYou)?.id;
	const results = text && !isLink ? searchDocuments(shown, text, yourId) : [];

	async function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isLink) {
			if (parseDriveFileId(text)) {
				await navigate({ to: "/documents/new", state: { driveLink: text } });
			}
			return;
		}
		const [best] = results;
		if (best?.current) {
			window.open(
				driveFileUrl(best.current.driveFileId),
				"_blank",
				"noopener,noreferrer"
			);
		} else if (best) {
			await navigate({
				to: "/documents/$documentId",
				params: { documentId: best.id },
			});
		}
	}

	return (
		<>
			<h1 className="sr-only">Documents</h1>
			<search>
				<form onSubmit={handleSubmit}>
					<input
						aria-label="Search documents or paste a Drive link"
						autoComplete="off"
						className="border-field placeholder:text-soft w-full rounded-lg border px-4 py-3 text-[17px]"
						enterKeyHint="go"
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Search, or paste a Drive link"
						type="search"
						value={query}
					/>
				</form>
			</search>
			<nav
				aria-label="Filter documents"
				className="mt-3.5 flex flex-wrap gap-2"
			>
				<FilterLink selected={!filter}>Everyone</FilterLink>
				{groups.map(({ id, name }) => (
					<FilterLink key={id} selected={filter === id} show={id}>
						{name}
					</FilterLink>
				))}
				{renewals.length > 0 || filter === "renewal" ? (
					<FilterLink selected={filter === "renewal"} show="renewal" warn>
						Needs renewal ({renewals.length})
					</FilterLink>
				) : null}
			</nav>
			<div className="mt-6">
				{isLink ? <PastedLink documents={documents} link={text} /> : null}
				{text && !isLink ? (
					<SearchResults filtered={Boolean(filter)} results={results} />
				) : null}
				{text ? null : (
					<BrowseList
						documents={shown}
						people={people}
						renewalOnly={filter === "renewal"}
					/>
				)}
			</div>
		</>
	);
}

interface FilterLinkProps {
	children: React.ReactNode;
	selected: boolean;
	show?: string;
	warn?: boolean;
}

function FilterLink({ children, selected, show, warn }: FilterLinkProps) {
	const color = warn ? "text-warn" : "";
	const selectedColor = warn
		? "border-warn bg-warn text-white"
		: "border-ink bg-ink text-white";
	return (
		<Link
			activeOptions={{ exact: true, includeSearch: true }}
			aria-current={selected ? "true" : undefined}
			className={`inline-flex min-h-9 items-center rounded-full border px-3.5 ${
				selected ? selectedColor : `border-line hover:bg-fill ${color}`
			}`}
			replace
			search={{ show }}
			to="/"
		>
			{children}
		</Link>
	);
}

function BrowseList({
	documents,
	people,
	renewalOnly,
}: {
	documents: DocumentSummary[];
	people: Person[];
	renewalOnly: boolean;
}) {
	if (renewalOnly && documents.length === 0) {
		return <p className="text-soft">Nothing needs renewal.</p>;
	}
	return (
		<div className="flex flex-col gap-6">
			{groupByPerson(documents, people).map((group) => (
				<section key={group.id}>
					<h2 className="mb-1.5 font-semibold">{group.name}</h2>
					<ul>
						{group.documents.map((document) => (
							<DocumentRow document={document} key={document.id} />
						))}
					</ul>
				</section>
			))}
		</div>
	);
}

function SearchResults({
	filtered,
	results,
}: {
	filtered: boolean;
	results: DocumentSummary[];
}) {
	return (
		<>
			<p className="sr-only" role="status">
				{results.length === 1 ? "1 result" : `${results.length} results`}
			</p>
			{results.length === 0 ? (
				<p className="text-soft">
					Nothing matches. Try a person or a document type.
					{filtered ? (
						<>
							{" "}
							<Link
								className="text-accent underline"
								replace
								search={{ show: undefined }}
								to="/"
							>
								Search everyone’s documents
							</Link>
						</>
					) : null}
				</p>
			) : (
				<ul>
					{results.map((document, index) => (
						<DocumentRow
							document={document}
							highlighted={index === 0}
							key={document.id}
							showPerson
						/>
					))}
				</ul>
			)}
		</>
	);
}

function PastedLink({
	documents,
	link,
}: {
	documents: DocumentSummary[];
	link: string;
}) {
	const driveFileId = parseDriveFileId(link);
	if (!driveFileId) {
		return (
			<p className="text-soft">
				That isn’t a link to a Google Drive file. In Drive, choose Share, then
				Copy link.
			</p>
		);
	}

	const existing = documents.find(
		(document) => document.current?.driveFileId === driveFileId
	);
	if (existing) {
		return (
			<>
				<p className="text-soft mb-2">This file is already in Shelf.</p>
				<ul>
					<DocumentRow document={existing} highlighted showPerson />
				</ul>
			</>
		);
	}

	return (
		<div className="bg-accent-soft flex flex-wrap items-center gap-3.5 rounded-lg px-3.5 py-3">
			<div className="min-w-48 flex-1">
				<p className="font-medium">That’s a Drive link</p>
				<p className="text-soft text-sm">
					Add its details so the family can find it.
				</p>
			</div>
			<Link
				className="btn btn-primary"
				state={{ driveLink: link }}
				to="/documents/new"
			>
				Add this file
			</Link>
		</div>
	);
}
