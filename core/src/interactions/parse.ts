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
import { MM_PER_METER } from "../space/index.ts";
import {
	INTERACTION_CODES,
	type InteractionRule,
	type InteractionRules,
} from "./interactions.ts";

export const INTERACTION_TABLES = {
	interactions: ["code", "name", "range_m", "stamina_cost"],
} as const;

export type InteractionTable = keyof typeof INTERACTION_TABLES;

const MAX_NAME = 16;
// Meters.
const MIN_RANGE = 0.1;
const MAX_RANGE = 100;
const MAX_COST = 100;

// Exactly one line for each code.
export function parseInteractions(
	rows: Rows<InteractionTable>,
): TableResult<InteractionTable, InteractionRules> {
	const rules = parseRows(
		"interactions",
		rows.interactions,
		["code"],
		parseRule,
	);
	if (rules.kind === "error") {
		return rules;
	}
	const missing = INTERACTION_CODES.filter(
		(code) => !rules.value.some((rule) => rule.code === code),
	);
	if (missing.length > 0) {
		return tableError("interactions", null, {
			kind: "missing-rows",
			rows: missing,
		});
	}
	return {
		kind: "ok",
		value: Object.fromEntries(
			rules.value.map((rule) => [rule.code, rule]),
		) as InteractionRules,
	};
}

function parseRule(row: Row): RowResult<InteractionRule> {
	const { code } = row;
	if (!isOneOf(INTERACTION_CODES, code)) {
		return bad("code", {
			kind: "one-of",
			values: INTERACTION_CODES,
		});
	}
	const name = (row.name ?? "").trim();
	if (name === "" || name.length > MAX_NAME) {
		return bad("name", { kind: "short-text", max: MAX_NAME });
	}
	const range = decimalCell(row, "range_m", MIN_RANGE, MAX_RANGE);
	if (range.kind === "error") {
		return range;
	}
	const cost = integerCell(row, "stamina_cost", 0, MAX_COST);
	if (cost.kind === "error") {
		return cost;
	}
	return good({
		code,
		name,
		range: Math.round(range.value * MM_PER_METER),
		staminaCost: cost.value,
	});
}
