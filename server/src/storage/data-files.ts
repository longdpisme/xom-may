import {
	INTERACTION_TABLES,
	type InteractionRule,
	ITEM_TABLES,
	type Item,
	parseInteractions,
	parseItems,
	parseRatings,
	parseStats,
	RATING_TABLES,
	type Rating,
	type Rows,
	STAT_TABLES,
	type Stats,
	type TableError,
	type TableResult,
} from "@city/core";
import type { Outcome } from "../game/index.ts";
import { ruleText } from "./config-error.ts";
import { type CsvRow, readCsv } from "./csv.ts";

export type TablePaths<T extends string> = Readonly<Record<T, string>>;
export type DataPaths = {
	readonly items: TablePaths<keyof typeof ITEM_TABLES>;
	readonly stats: TablePaths<keyof typeof STAT_TABLES>;
	readonly ratings: TablePaths<keyof typeof RATING_TABLES>;
	readonly interactions: TablePaths<keyof typeof INTERACTION_TABLES>;
};
type Files<T extends string> = Readonly<Record<T, readonly CsvRow[]>>;

export function loadItems(paths: DataPaths["items"]): Outcome<readonly Item[]> {
	return loadTables(paths, ITEM_TABLES, parseItems);
}

export function loadStats(paths: DataPaths["stats"]): Outcome<Stats> {
	return loadTables(paths, STAT_TABLES, parseStats);
}

export function loadRatings(
	paths: DataPaths["ratings"],
): Outcome<readonly Rating[]> {
	return loadTables(paths, RATING_TABLES, parseRatings);
}

export function loadInteractions(
	paths: DataPaths["interactions"],
): Outcome<readonly InteractionRule[]> {
	return loadTables(paths, INTERACTION_TABLES, parseInteractions);
}

// One file per table.
function loadTables<T extends string, V>(
	paths: TablePaths<T>,
	columns: Readonly<Record<T, readonly string[]>>,
	parse: (rows: Rows<T>) => TableResult<T, V>,
): Outcome<V> {
	const read: [T, readonly CsvRow[]][] = [];
	for (const table of Object.keys(columns) as T[]) {
		const rows = readCsv(paths[table], columns[table]);
		if (rows.kind === "error") {
			return rows;
		}
		read.push([table, rows.value]);
	}
	const files = Object.fromEntries(read) as Files<T>;
	const cells = read.map(([table, rows]) => [
		table,
		rows.map((row) => row.cells),
	]);
	const result = parse(Object.fromEntries(cells) as Rows<T>);
	return result.kind === "ok"
		? result
		: {
				kind: "error",
				message: errorText(result.error, paths, files),
			};
}

function errorText<T extends string>(
	{ table, cell, rule }: TableError<T>,
	paths: TablePaths<T>,
	files: Files<T>,
): string {
	if (cell === null) {
		return `${paths[table]}: ${ruleText(rule)}`;
	}
	const line = files[table][cell.row]?.line;
	return `${paths[table]} line ${line}, ${cell.column}: ${ruleText(rule)}`;
}
