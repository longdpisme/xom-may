import {
	EFFECT_MODES,
	type Effect,
	MAX_AMOUNT,
	STAT_CODES,
} from "../health/index.ts";
import {
	bad,
	decimalCell,
	good,
	integerCell,
	isCode,
	isOneOf,
	parseRows,
	type Row,
	type RowResult,
	type Rows,
	type TableResult,
	tableError,
} from "../shared/index.ts";
import {
	type Ability,
	type Consumable,
	type Container,
	ITEM_ACTIONS,
	type Item,
} from "./items.ts";
import { isShape, MAX_SIDE } from "./shape.ts";

// One table holds what all items share, then one table per ability.
export const ITEM_TABLES = {
	items: [
		"code",
		"name",
		"kind",
		"weight",
		"volume",
		"durability_max",
		"shape",
	],
	consumables: ["item_code", "action", "digest_time"],
	item_effects: ["item_code", "stat", "mode", "amount"],
	containers: ["item_code", "width", "height", "max_load"],
} as const;

export type ItemTable = keyof typeof ITEM_TABLES;

type Common = Omit<Item, "abilities">;
type Owned<T> = { readonly code: string; readonly value: T };
type Usage = Omit<Consumable, "effects">;

// 10 g to 10 tons, 10 ml to 10 m3.
const MIN_SIZE = 0.01;
const MAX_SIZE = 10_000;
const MAX_DURABILITY = 10_000;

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
	const usages = parseOwned(
		"consumables",
		rows.consumables,
		{ table: "items", owners: commons.value },
		["item_code"],
		parseUsage,
	);
	if (usages.kind === "error") {
		return usages;
	}
	const effects = parseOwned(
		"item_effects",
		rows.item_effects,
		{ table: "consumables", owners: usages.value },
		["item_code", "stat", "mode"],
		parseEffect,
	);
	if (effects.kind === "error") {
		return effects;
	}
	const containers = parseOwned(
		"containers",
		rows.containers,
		{ table: "items", owners: commons.value },
		["item_code"],
		parseContainer,
	);
	if (containers.kind === "error") {
		return containers;
	}
	const consumables = combine(usages.value, effects.value);
	return consumables.kind === "error"
		? consumables
		: {
				kind: "ok",
				value: withAbilities(commons.value, [
					...consumables.value,
					...containers.value,
				]),
			};
}

// Rows that belong to a row of another table, by item_code.
function parseOwned<T>(
	table: ItemTable,
	rows: readonly Row[],
	parent: {
		readonly table: ItemTable;
		readonly owners: readonly { readonly code: string }[];
	},
	keys: readonly string[],
	parse: (row: Row) => RowResult<T>,
): TableResult<ItemTable, readonly Owned<T>[]> {
	const codes = new Set(parent.owners.map(({ code }) => code));
	return parseRows(table, rows, keys, (row) => {
		const code = row.item_code ?? "";
		if (!codes.has(code)) {
			return bad("item_code", {
				kind: "unknown-item",
				table: parent.table,
			});
		}
		const parsed = parse(row);
		return parsed.kind === "error"
			? parsed
			: good({ code, value: parsed.value });
	});
}

function combine(
	usages: readonly Owned<Usage>[],
	effects: readonly Owned<Effect>[],
): TableResult<ItemTable, readonly Owned<Consumable>[]> {
	const idle = usages.findIndex(
		({ code }) => !effects.some((effect) => effect.code === code),
	);
	return idle === -1
		? {
				kind: "ok",
				value: usages.map(({ code, value }) => ({
					code,
					value: {
						...value,
						effects: valuesOf(
							effects,
							code,
						),
					},
				})),
			}
		: tableError(
				"consumables",
				{ row: idle, column: "item_code" },
				{ kind: "no-effect" },
			);
}

// Some items can do nothing but be carried.
function withAbilities(
	commons: readonly Common[],
	abilities: readonly Owned<Ability>[],
): readonly Item[] {
	return commons.map((common) => ({
		...common,
		abilities: valuesOf(abilities, common.code),
	}));
}

function valuesOf<T>(owned: readonly Owned<T>[], code: string): readonly T[] {
	return owned
		.filter((entry) => entry.code === code)
		.map(({ value }) => value);
}

function parseCommon(row: Row): RowResult<Common> {
	const { code = "", kind = "", shape = "" } = row;
	const name = (row.name ?? "").trim();
	if (!isCode(code)) {
		return bad("code", { kind: "code" });
	}
	if (name === "") {
		return bad("name", { kind: "text" });
	}
	if (!isCode(kind)) {
		return bad("kind", { kind: "code" });
	}
	const weight = decimalCell(row, "weight", MIN_SIZE, MAX_SIZE);
	if (weight.kind === "error") {
		return weight;
	}
	const volume = decimalCell(row, "volume", MIN_SIZE, MAX_SIZE);
	if (volume.kind === "error") {
		return volume;
	}
	const durabilityMax = row.durability_max
		? integerCell(row, "durability_max", 1, MAX_DURABILITY)
		: good(null);
	if (durabilityMax.kind === "error") {
		return durabilityMax;
	}
	if (!isShape(shape)) {
		return bad("shape", { kind: "shape", max: MAX_SIDE });
	}
	return good({
		code,
		name,
		kind,
		weight: weight.value,
		volume: volume.value,
		durabilityMax: durabilityMax.value,
		shape,
	});
}

function parseUsage(row: Row): RowResult<Usage> {
	const { action } = row;
	if (!isOneOf(ITEM_ACTIONS, action)) {
		return bad("action", { kind: "one-of", values: ITEM_ACTIONS });
	}
	const digestTime = integerCell(row, "digest_time", 1, 120);
	return digestTime.kind === "error"
		? digestTime
		: good({
				kind: "consumable",
				action,
				digestTime: digestTime.value,
			});
}

function parseContainer(row: Row): RowResult<Container> {
	const width = integerCell(row, "width", 1, MAX_SIDE);
	if (width.kind === "error") {
		return width;
	}
	const height = integerCell(row, "height", 1, MAX_SIDE);
	if (height.kind === "error") {
		return height;
	}
	const maxLoad = decimalCell(row, "max_load", MIN_SIZE, MAX_SIZE);
	return maxLoad.kind === "error"
		? maxLoad
		: good({
				kind: "container",
				width: width.value,
				height: height.value,
				maxLoad: maxLoad.value,
			});
}

function parseEffect(row: Row): RowResult<Effect> {
	const { stat, mode } = row;
	if (!isOneOf(STAT_CODES, stat)) {
		return bad("stat", { kind: "one-of", values: STAT_CODES });
	}
	if (!isOneOf(EFFECT_MODES, mode)) {
		return bad("mode", { kind: "one-of", values: EFFECT_MODES });
	}
	const amount = decimalCell(row, "amount", -MAX_AMOUNT, MAX_AMOUNT);
	if (amount.kind === "error") {
		return amount;
	}
	return amount.value === 0
		? bad("amount", { kind: "not-zero" })
		: good({ stat, mode, amount: amount.value });
}
