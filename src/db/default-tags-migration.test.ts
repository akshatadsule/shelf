// @vitest-environment node
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, test } from "vitest";

const OLD = [
	"0000_init",
	"0001_seed_document_types",
	"0002_add_people",
	"0003_backfill_people",
	"0004_drop_document_person",
	"0005_add_default_tags",
	"0006_seed_default_tags",
];

async function apply(client: PGlite, names: string[]) {
	const files = await Promise.all(
		names.map((name) => readFile(`drizzle/${name}.sql`, "utf8"))
	);
	// One transaction, as the migrator runs them.
	await client.exec(`begin; ${files.join(";\n")}; commit;`);
}

test("puts default tags first on existing documents, without repeats", async () => {
	const client = new PGlite();
	await apply(client, OLD);
	await client.exec(`
		insert into documents (title, doc_type, tags) values
			('a', 'passport', '{}'),
			('b', 'passport', '{family,travel}'),
			('c', 'passport', '{ID,travel}'),
			('d', 'receipt', '{kitchen,home,Kitchen}'),
			('e', 'tax_return', '{}');
	`);
	await apply(client, [
		"0007_backfill_default_tags",
		"0008_default_tags_first",
	]);

	const { rows } = await client.query(
		"select title, tags from documents order by title"
	);
	expect(rows).toEqual([
		{ title: "a", tags: ["id", "travel"] },
		{ title: "b", tags: ["id", "travel", "family"] },
		{ title: "c", tags: ["id", "travel"] },
		{ title: "d", tags: ["kitchen", "home"] },
		{ title: "e", tags: ["tax"] },
	]);
	await client.close();
});
