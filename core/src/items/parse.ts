import {
	EFFECT_CODES,
	type EffectCode,
	type Effects,
} from "../health/index.ts";
import {
	bad,
	decimalCell,
	good,
	integerCell,
	isOneOf,
	parseRows,
	type Row,
	type RowResult,
	type Rows,
	type TableResult,
	tableError,
} from "../shared/index.ts";
import { type Ability, ITEM_ACTIONS, ITEM_KINDS, type Item } from "./items.ts";

// One table holds what all items share, then one table per ability.
export const ITEM_TABLES = {
	items: ["code", "name", "kind", "weight", "volume", "durability_max"],
	consumables: ["item_code", "action", ...EFFECT_CODES, "digest_min"],
} as const;

export type ItemTable = keyof typeof ITEM_TABLES;

type Common = Omit<Item, "abilities">;
type OwnedAbility = { readonly code: string; readonly ability: Ability };

// 10 g to 10 tons, 10 ml to 10 m3.
const MIN_SIZE = 0.01;
const MAX_SIZE = 10_000;
const MAX_DURABILITY = 10_000;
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
		["item_code"],
		(row) =>
			codes.has(row.item_code ?? "")
				? parseConsumable(row)
				: bad("item_code", { kind: "unknown-item" }),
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
	const { code = "", kind } = row;
	const name = (row.name ?? "").trim();
	if (!CODE_PATTERN.test(code)) {
		return bad("code", { kind: "code" });
	}
	if (name === "") {
		return bad("name", { kind: "text" });
	}
	if (!isOneOf(ITEM_KINDS, kind)) {
		return bad("kind", { kind: "one-of", values: ITEM_KINDS });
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
	return good({
		code,
		name,
		kind,
		weight: weight.value,
		volume: volume.value,
		durabilityMax: durabilityMax.value,
	});
}

function parseConsumable(row: Row): RowResult<OwnedAbility> {
	const { action } = row;
	if (!isOneOf(ITEM_ACTIONS, action)) {
		return bad("action", { kind: "one-of", values: ITEM_ACTIONS });
	}
	const effects = parseEffects(row);
	if (effects.kind === "error") {
		return effects;
	}
	const minutes = integerCell(row, "digest_min", 1, 120);
	if (minutes.kind === "error") {
		return minutes;
	}
	return good({
		code: row.item_code ?? "",
		ability: {
			kind: "consumable",
			action,
			effects: effects.value,
			minutes: minutes.value,
		},
	});
}

// An empty cell: no effect on that stat.
function parseEffects(row: Row): RowResult<Effects> {
	const effects: [EffectCode, number][] = [];
	for (const code of EFFECT_CODES) {
		const points = row[code]
			? integerCell(row, code, 0, 100)
			: good(0);
		if (points.kind === "error") {
			return points;
		}
		effects.push([code, points.value]);
	}
	return effects.some(([, points]) => points > 0)
		? good(Object.fromEntries(effects) as Effects)
		: bad(EFFECT_CODES[0], {
				kind: "no-effect",
				columns: EFFECT_CODES,
			});
}
