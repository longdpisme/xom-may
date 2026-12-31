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
	unreachable,
} from "../shared/index.ts";
import { MM_PER_METER } from "../space/index.ts";
import {
	DESTINATIONS,
	EFFECT_KINDS,
	type InteractionEffect,
	type InteractionRule,
} from "./interactions.ts";

export const INTERACTION_TABLES = {
	interactions: [
		"code",
		"name",
		"range",
		"stamina_cost",
		"effect",
		"amount",
		"destination",
	],
} as const;

export type InteractionTable = keyof typeof INTERACTION_TABLES;

const MAX_NAME = 16;
// Meters.
const MIN_LENGTH = 0.1;
const MAX_LENGTH = 100;
const MAX_COST = 100;
const MIN_FORCE = 0.1;
const MAX_FORCE = 10;

export function parseInteractions(
	rows: Rows<InteractionTable>,
): TableResult<InteractionTable, readonly InteractionRule[]> {
	const { interactions } = rows;
	return parseRows("interactions", interactions, ["code"], parseRule);
}

function parseRule(row: Row): RowResult<InteractionRule> {
	const { code = "" } = row;
	if (!isCode(code)) {
		return bad("code", { kind: "code" });
	}
	const name = (row.name ?? "").trim();
	if (name === "" || name.length > MAX_NAME) {
		return bad("name", { kind: "short-text", max: MAX_NAME });
	}
	const range = lengthCell(row, "range", 0);
	if (range.kind === "error") {
		return range;
	}
	const cost = integerCell(row, "stamina_cost", 0, MAX_COST);
	if (cost.kind === "error") {
		return cost;
	}
	const effect = parseEffect(row);
	if (effect.kind === "error") {
		return effect;
	}
	return good({
		code,
		name,
		range: range.value,
		staminaCost: cost.value,
		effect: effect.value,
	});
}

function parseEffect(row: Row): RowResult<InteractionEffect> {
	const { effect: kind, amount, destination } = row;
	if (!isOneOf(EFFECT_KINDS, kind)) {
		return bad("effect", { kind: "one-of", values: EFFECT_KINDS });
	}
	if (kind !== "move_item" && destination !== "") {
		return bad("destination", { kind: "empty" });
	}
	switch (kind) {
		case "none":
		case "use_item":
		case "revive":
			return amount === ""
				? good({ kind })
				: bad("amount", { kind: "empty" });
		case "push": {
			const length = lengthCell(row, "amount", MIN_LENGTH);
			return length.kind === "error"
				? length
				: good({ kind, distance: length.value });
		}
		case "injure": {
			const force = decimalCell(
				row,
				"amount",
				MIN_FORCE,
				MAX_FORCE,
			);
			return force.kind === "error"
				? force
				: good({ kind, force: force.value });
		}
		case "move_item":
			if (amount !== "") {
				return bad("amount", { kind: "empty" });
			}
			return isOneOf(DESTINATIONS, destination)
				? good({ kind, destination })
				: bad("destination", {
						kind: "one-of",
						values: DESTINATIONS,
					});
		default:
			return unreachable(kind);
	}
}

// Meters in the file, millimeters in the game.
function lengthCell(row: Row, column: string, min: number): RowResult<number> {
	const meters = decimalCell(row, column, min, MAX_LENGTH);
	return meters.kind === "error"
		? meters
		: good(Math.round(meters.value * MM_PER_METER));
}
