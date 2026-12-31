import {
	bad,
	good,
	integerCell,
	parseRows,
	type Row,
	type RowResult,
	type Rows,
	type TableResult,
	tableError,
} from "../shared/index.ts";
import { type Ability, ITEM_KINDS, type Item, type ItemKind } from "./items.ts";

// One table holds what all items share, then one table per ability.
export const ITEM_TABLES = {
	items: ["code", "name", "kind"],
	consumables: ["code", "food", "water", "minutes"],
} as const;

export type ItemTable = keyof typeof ITEM_TABLES;

type Common = Omit<Item, "abilities">;
type OwnedAbility = { readonly code: string; readonly ability: Ability };

const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseItems(
	rows: Rows<ItemTable>,
): TableResult<ItemTable, readonly Item[]> {
	if (rows.items.length === 0) {
		return tableError("items", null, { kind: "no-items" });
	}
	const commons = parseRows("items", rows.items, ["code"], parseCommon);
	if (commons.kind === "error") {
		return commons;
	}
	const codes = new Set(commons.value.map(({ code }) => code));
	const abilities = parseRows(
		"consumables",
		rows.consumables,
		["code"],
		(row) =>
			codes.has(row.code ?? "")
				? parseConsumable(row)
				: bad("code", { kind: "unknown-item" }),
	);
	if (abilities.kind === "error") {
		return abilities;
	}
	return combine(commons.value, abilities.value);
}

function combine(
	commons: readonly Common[],
	owned: readonly OwnedAbility[],
): TableResult<ItemTable, readonly Item[]> {
	const items = commons.map((common) => ({
		...common,
		abilities: owned
			.filter(({ code }) => code === common.code)
			.map(({ ability }) => ability),
	}));
	const row = items.findIndex(({ abilities }) => abilities.length === 0);
	return row === -1
		? { kind: "ok", value: items }
		: tableError(
				"items",
				{ row, column: "code" },
				{
					kind: "no-ability",
				},
			);
}

function parseCommon(row: Row): RowResult<Common> {
	const { code = "", name = "", kind = "" } = row;
	if (!CODE_PATTERN.test(code)) {
		return bad("code", { kind: "code" });
	}
	if (name.trim() === "") {
		return bad("name", { kind: "text" });
	}
	if (!isItemKind(kind)) {
		return bad("kind", { kind: "one-of", values: ITEM_KINDS });
	}
	return good({ code, name: name.trim(), kind });
}

function parseConsumable(row: Row): RowResult<OwnedAbility> {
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
	const minutes = integerCell(row, "minutes", 1, 120);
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

function points(row: Row, column: "food" | "water"): RowResult<number> {
	return row[column] ? integerCell(row, column, 0, 100) : good(0);
}

function isItemKind(kind: string): kind is ItemKind {
	return ITEM_KINDS.some((known) => known === kind);
}
