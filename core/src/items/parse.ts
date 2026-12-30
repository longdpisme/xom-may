import { type ConfigRule, isIntegerBetween } from "../shared/index.ts";
import { type Ability, ITEM_KINDS, type Item, type ItemKind } from "./items.ts";

// One table holds what all items share, then one table per ability.
export const ITEM_TABLES = {
	items: ["code", "name", "kind"],
	consumables: ["code", "food", "water", "minutes"],
} as const;

export type ItemTable = keyof typeof ITEM_TABLES;
// Cells as text, a missing one is "".
export type ItemRow = Readonly<Record<string, string>>;
export type ItemRows = Readonly<Record<ItemTable, readonly ItemRow[]>>;

// row: index in the table. null: the whole table is wrong.
export type ItemError = {
	readonly table: ItemTable;
	readonly cell: { readonly row: number; readonly column: string } | null;
	readonly rule: ConfigRule;
};
export type ItemsResult =
	| { kind: "ok"; value: readonly Item[] }
	| { kind: "error"; error: ItemError };

type RowResult<T> =
	| { kind: "ok"; value: T }
	| { kind: "error"; column: string; rule: ConfigRule };
type Common = Omit<Item, "abilities">;
type Skill = { readonly code: string; readonly ability: Ability };

const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DIGITS_PATTERN = /^\d+$/;

export function parseItems(rows: ItemRows): ItemsResult {
	if (rows.items.length === 0) {
		const rule = { kind: "no-items" } as const;
		return {
			kind: "error",
			error: { table: "items", cell: null, rule },
		};
	}
	const commons = parseRows("items", rows.items, parseCommon);
	if (commons.kind === "error") {
		return commons;
	}
	const codes = new Set(commons.value.map(({ code }) => code));
	const skills = parseRows("consumables", rows.consumables, (row) =>
		codes.has(row.code ?? "")
			? parseConsumable(row)
			: bad("code", { kind: "unknown-item" }),
	);
	if (skills.kind === "error") {
		return skills;
	}
	return combine(commons.value, skills.value);
}

function combine(
	commons: readonly Common[],
	skills: readonly Skill[],
): ItemsResult {
	const items = commons.map((common) => ({
		...common,
		abilities: skills
			.filter(({ code }) => code === common.code)
			.map(({ ability }) => ability),
	}));
	const row = items.findIndex(({ abilities }) => abilities.length === 0);
	return row === -1
		? { kind: "ok", value: items }
		: {
				kind: "error",
				error: {
					table: "items",
					cell: { row, column: "code" },
					rule: { kind: "no-ability" },
				},
			};
}

function parseRows<T extends { readonly code: string }>(
	table: ItemTable,
	rows: readonly ItemRow[],
	parse: (row: ItemRow) => RowResult<T>,
): { kind: "ok"; value: readonly T[] } | { kind: "error"; error: ItemError } {
	const values: T[] = [];
	const codes = new Set<string>();
	for (const [index, row] of rows.entries()) {
		const result = codes.has(row.code ?? "")
			? bad("code", { kind: "duplicate-code" })
			: parse(row);
		if (result.kind === "error") {
			const { column, rule } = result;
			const cell = { row: index, column };
			return { kind: "error", error: { table, cell, rule } };
		}
		codes.add(result.value.code);
		values.push(result.value);
	}
	return { kind: "ok", value: values };
}

function parseCommon(row: ItemRow): RowResult<Common> {
	const { code = "", name = "", kind = "" } = row;
	if (!CODE_PATTERN.test(code)) {
		return bad("code", { kind: "item-code" });
	}
	if (name.trim() === "") {
		return bad("name", { kind: "text" });
	}
	if (!isItemKind(kind)) {
		return bad("kind", { kind: "one-of", values: ITEM_KINDS });
	}
	return good({ code, name: name.trim(), kind });
}

function parseConsumable(row: ItemRow): RowResult<Skill> {
	const food = points(row, "food");
	if (food.kind === "error") {
		return food;
	}
	const water = points(row, "water");
	if (water.kind === "error") {
		return water;
	}
	if (food.value === 0 && water.value === 0) {
		return bad("food", { kind: "no-effect" });
	}
	const minutes = integer(row.minutes ?? "", "minutes", 1, 120);
	if (minutes.kind === "error") {
		return minutes;
	}
	return good({
		code: row.code ?? "",
		ability: {
			kind: "consumable",
			food: food.value,
			water: water.value,
			minutes: minutes.value,
		},
	});
}

function points(row: ItemRow, column: "food" | "water"): RowResult<number> {
	return integer(row[column] || "0", column, 0, 100);
}

// Number() alone would take "0x10", "1e2" and "".
function integer(
	text: string,
	column: string,
	min: number,
	max: number,
): RowResult<number> {
	const value = DIGITS_PATTERN.test(text) ? Number(text) : null;
	return isIntegerBetween(value, min, max)
		? good(value)
		: bad(column, { kind: "integer", min, max });
}

function isItemKind(kind: string): kind is ItemKind {
	return ITEM_KINDS.some((known) => known === kind);
}

function good<T>(value: T): RowResult<T> {
	return { kind: "ok", value };
}

function bad(
	column: string,
	rule: ConfigRule,
): { kind: "error"; column: string; rule: ConfigRule } {
	return { kind: "error", column, rule };
}
