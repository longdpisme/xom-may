import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import type { Outcome } from "../game/index.ts";
import { attempt } from "./attempt.ts";

export type CsvRow = {
	readonly line: number;
	readonly cells: Readonly<Record<string, string>>;
};
type Parsed = {
	readonly record: readonly string[];
	readonly info: { readonly lines: number };
};
type Line = { readonly line: number; readonly cells: readonly string[] };

export function readCsv(
	path: string,
	columns: readonly string[],
): Outcome<readonly CsvRow[]> {
	const lines = attempt(() => readLines(path));
	if (lines.kind === "error") {
		return fail(`Cannot read ${path}: ${lines.message}`);
	}
	const [header, ...rest] = lines.value;
	if (header === undefined) {
		return fail(`${path}: file is empty`);
	}
	const problem = headerProblem(header.cells, columns);
	if (problem !== null) {
		return fail(`${path} line ${header.line}${problem}`);
	}
	// A cell with no column over it: often a name with a comma
	// and no quotes.
	const stray = rest.find(({ cells }) =>
		cells.some(
			(cell, index) => cell !== "" && !header.cells[index],
		),
	);
	if (stray !== undefined) {
		return fail(
			`${path} line ${stray.line}: more cells than columns, put text with a comma in double quotes`,
		);
	}
	const rows = rest.map(({ line, cells }) => ({
		line,
		cells: Object.fromEntries(
			columns.map((column) => [
				column,
				cells[header.cells.indexOf(column)] ?? "",
			]),
		),
	}));
	return { kind: "ok", value: rows };
}

function readLines(path: string): readonly Line[] {
	const text = decodeUtf8(readFileSync(path));
	// The typings leave out what the info option adds.
	const records = parse(text, {
		info: true,
		relax_column_count: true,
		trim: true,
	}) as unknown as readonly Parsed[];
	// Spreadsheets save cleared rows as ",,".
	return records
		.map(({ record, info }) => ({
			line: info.lines,
			cells: record,
		}))
		.filter(({ cells }) => cells.some((cell) => cell !== ""));
}

// Drops the byte order mark that Excel writes.
function decodeUtf8(bytes: Uint8Array): string {
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		throw new Error("must be saved as UTF-8");
	}
}

// The parser itself accepts all of these without a word.
function headerProblem(
	header: readonly string[],
	columns: readonly string[],
): string | null {
	if (header.length === 1 && header[0]?.includes(";")) {
		return ": must be separated by commas, not semicolons";
	}
	const names = header.filter((name) => name !== "");
	const unknown = names.find((name) => !columns.includes(name));
	if (unknown !== undefined) {
		return `, ${unknown}: unknown column`;
	}
	const twice = names.find((name, index) => names.indexOf(name) < index);
	if (twice !== undefined) {
		return `, ${twice}: column appears twice`;
	}
	const missing = columns.find((column) => !names.includes(column));
	return missing === undefined ? null : `, ${missing}: column is missing`;
}

function fail(message: string): { kind: "error"; message: string } {
	return { kind: "error", message };
}
