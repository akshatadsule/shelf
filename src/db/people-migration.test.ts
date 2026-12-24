// @vitest-environment node
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "vitest";

const OLD = ["0000_init", "0001_seed_document_types"];
const NEW = [
	"0002_add_people",
	"0003_backfill_people",
	"0004_drop_document_person",
];

async function apply(client: PGlite, names: string[]) {
	const files = await Promise.all(
		names.map((name) => readFile(`drizzle/${name}.sql`, "utf8"))
	);
	// One transaction, as the migrator runs them.
	await client.exec(`begin; ${files.join(";\n")}; commit;`);
}

test("turns free-text people into rows without losing any", async () => {
	const client = new PGlite();
	await apply(client, OLD);
	await client.exec(`
		insert into documents (title, doc_type, person) values
			('a', 'passport', 'Alex'),
			('b', 'passport', ' alex '),
			('c', 'passport', 'Sam'),
			('d', 'passport', 'household'),
			('e', 'passport', ' '),
			('f', 'passport', null);
	`);
	await apply(client, NEW);

	const { rows } = await client.query(`
		select title, lower(name) as name
		from documents left join people on people.id = person_id
		order by title
	`);
	expect(rows).toEqual([
		{ title: "a", name: "alex" },
		{ title: "b", name: "alex" },
		{ title: "c", name: "sam" },
		{ title: "d", name: null },
		{ title: "e", name: null },
		{ title: "f", name: null },
	]);
	await client.close();
});
