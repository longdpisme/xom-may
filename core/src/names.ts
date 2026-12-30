export type NameResult = { kind: "ok"; name: string } | { kind: "bad-name" };

const MIN_LENGTH = 2;
export const MAX_NAME_LENGTH = 16;
const NAME_PATTERN = /^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u;
const FALLBACK_ID = "char";

export function parseName(raw: string): NameResult {
	const name = raw.trim().normalize("NFC");
	const length = [...name].length;
	const valid =
		length >= MIN_LENGTH &&
		length <= MAX_NAME_LENGTH &&
		NAME_PATTERN.test(name);
	return valid ? { kind: "ok", name } : { kind: "bad-name" };
}

export function sameName(a: string, b: string): boolean {
	return a.toLowerCase() === b.toLowerCase();
}

export function makeId(name: string, taken: readonly string[]): string {
	const base = slug(name) || FALLBACK_ID;
	let id = base;
	for (let n = 2; taken.includes(id); n++) {
		id = `${base}-${n}`;
	}
	return id;
}

function slug(name: string): string {
	return name
		.toLowerCase()
		.replaceAll("đ", "d") // NFD does not split this letter
		.normalize("NFD")
		.replace(/[^a-z0-9 ]/g, "")
		.trim()
		.replace(/ +/g, "-");
}
