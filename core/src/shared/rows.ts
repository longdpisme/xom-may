import { type ConfigRule, isIntegerBetween } from "./checks.ts";

// Cells as text, a missing one is "".
export type Row = Readonly<Record<string, string>>;
export type Rows<T extends string> = Readonly<Record<T, readonly Row[]>>;

// row: index in the table. null: the whole table is wrong.
export type TableError<T extends string> = {
	readonly table: T;
	readonly cell: { readonly row: number; readonly column: string } | null;
	readonly rule: ConfigRule;
};
export type TableResult<T extends string, V> =
	{ kind: "ok"; value: V } | { kind: "error"; error: TableError<T> };

export type RowResult<V> =
	| { kind: "ok"; value: V }
	| { kind: "error"; column: string; rule: ConfigRule };

const DIGITS_PATTERN = /^-?\d+$/;
const CODE_PATTERN = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const DECIMAL_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

export function isCode(text: string): boolean {
	return CODE_PATTERN.test(text);
}

// keys: the columns that together name one row.
export function parseRows<T extends string, V>(
	table: T,
	rows: readonly Row[],
	keys: readonly string[],
	parse: (row: Row) => RowResult<V>,
): TableResult<T, readonly V[]> {
	const values: V[] = [];
	const seen = new Set<string>();
	for (const [index, row] of rows.entries()) {
		const key = keys.map((column) => row[column]).join(" ");
		const result = seen.has(key)
			? bad(keys.at(-1) ?? "code", { kind: "duplicate-code" })
			: parse(row);
		if (result.kind === "error") {
			const { column, rule } = result;
			const cell = { row: index, column };
			return tableError(table, cell, rule);
		}
		seen.add(key);
		values.push(result.value);
	}
	return { kind: "ok", value: values };
}

export function tableError<T extends string>(
	table: T,
	cell: TableError<T>["cell"],
	rule: ConfigRule,
): { kind: "error"; error: TableError<T> } {
	return { kind: "error", error: { table, cell, rule } };
}

// Number() alone would take "0x10", "1e2" and "".
export function integerCell(
	row: Row,
	column: string,
	min: number,
	max: number,
): RowResult<number> {
	const text = row[column] ?? "";
	const value = DIGITS_PATTERN.test(text) ? Number(text) : null;
	return isIntegerBetween(value, min, max)
		? good(value)
		: bad(column, { kind: "integer", min, max });
}

export function decimalCell(
	row: Row,
	column: string,
	min: number,
	max: number,
): RowResult<number> {
	const text = row[column] ?? "";
	const value = DECIMAL_PATTERN.test(text) ? Number(text) : null;
	return value !== null && value >= min && value <= max
		? good(value)
		: bad(column, { kind: "decimal", min, max });
}

export function good<V>(value: V): RowResult<V> {
	return { kind: "ok", value };
}

export function bad(
	column: string,
	rule: ConfigRule,
): { kind: "error"; column: string; rule: ConfigRule } {
	return { kind: "error", column, rule };
}
