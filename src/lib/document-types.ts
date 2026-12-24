// A document type's key: lowercase letters, numbers and underscores, starting
// with a letter (passport, auto_insurance). Shared by the forms and the server.
export const DOCUMENT_TYPE_KEY = /^[a-z][a-z0-9_]*$/u;

interface TypeName {
	key: string;
	label: string;
}

const normalize = (label: string) => label.trim().toLowerCase();

export function hasLabel(types: TypeName[], label: string): boolean {
	return types.some((type) => normalize(type.label) === normalize(label));
}

const ACCENTS = /\p{M}/gu;
const NOT_KEY_CHARACTERS = /[^a-z0-9]+/gu;
const OUTER_UNDERSCORES = /^_+|_+$/gu;

// Makes an unused key from a label, so nobody has to think of one: "Auto
// insurance" becomes auto_insurance. Labels without Latin letters get "type".
export function newTypeKey(label: string, types: TypeName[]): string {
	const slug = label
		.normalize("NFKD")
		.replace(ACCENTS, "")
		.toLowerCase()
		.replace(NOT_KEY_CHARACTERS, "_")
		.replace(OUTER_UNDERSCORES, "");
	let base = slug || "type";
	if (!DOCUMENT_TYPE_KEY.test(base)) {
		base = `type_${base}`;
	}
	const taken = new Set(types.map((type) => type.key));
	let key = base;
	for (let n = 2; taken.has(key); n += 1) {
		key = `${base}_${n}`;
	}
	return key;
}
