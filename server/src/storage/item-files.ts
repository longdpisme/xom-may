import {
	ITEM_TABLES,
	type Item,
	type ItemError,
	type ItemTable,
	parseItems,
} from "@city/core";
import type { Outcome } from "../game/index.ts";
import { ruleText } from "./config-error.ts";
import { type CsvRow, readCsv } from "./csv.ts";

export type ItemPaths = Readonly<Record<ItemTable, string>>;

export function loadItems(paths: ItemPaths): Outcome<readonly Item[]> {
	const items = readCsv(paths.items, ITEM_TABLES.items);
	if (items.kind === "error") {
		return items;
	}
	const consumables = readCsv(paths.consumables, ITEM_TABLES.consumables);
	if (consumables.kind === "error") {
		return consumables;
	}
	const files = { items: items.value, consumables: consumables.value };
	const result = parseItems({
		items: files.items.map(({ cells }) => cells),
		consumables: files.consumables.map(({ cells }) => cells),
	});
	return result.kind === "ok"
		? result
		: {
				kind: "error",
				message: errorText(result.error, paths, files),
			};
}

function errorText(
	{ table, cell, rule }: ItemError,
	paths: ItemPaths,
	files: Readonly<Record<ItemTable, readonly CsvRow[]>>,
): string {
	if (cell === null) {
		return `${paths[table]}: ${ruleText(rule)}`;
	}
	const line = files[table][cell.row]?.line;
	return `${paths[table]} line ${line}, ${cell.column}: ${ruleText(rule)}`;
}
