import {
	ACTIVITIES,
	type Activity,
	mapStats,
	STAT_CODES,
	STAT_THRESHOLDS,
	type StatCode,
	type StatOf,
	type Stats,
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

export const STAT_TABLES = {
	stats: [
		"code",
		"name",
		"unit",
		"decimals",
		"enabled",
		"min",
		"max",
		"start",
		"respawn",
		...ACTIVITIES,
		"pull",
	],
	thresholds: ["stat", "code", "points"],
} as const;

export type StatTable = keyof typeof STAT_TABLES;

type Common = Omit<StatOf<StatCode>, "thresholds">;
type Threshold = {
	readonly stat: StatCode;
	readonly code: string;
	readonly points: number;
};
type Points = Readonly<Record<string, number>>;

// Three digits, so bars and numbers stay in line.
const MAX_POINTS = 999;
// First aid gives 10 points before anyone wakes.
const MIN_RANGE = 10;
const MAX_RATE = 500;
const MAX_NAME = 16;
// Fits the column of the live view.
const MAX_UNIT = 3;
const MAX_DECIMALS = 1;
// Percent a minute. Above this, one tick could jump past the start.
const MAX_PULL = 600;
// Trouble starts at the first threshold, going up.
const RISING: readonly StatCode[] = ["heart_rate", "alcohol", "toxin"];
const YES_NO = ["yes", "no"] as const;
const LIMITED = STAT_CODES.filter((code) => STAT_THRESHOLDS[code].length > 0);

export function parseStats(
	rows: Rows<StatTable>,
): TableResult<StatTable, Stats> {
	const commons = parseRows("stats", rows.stats, ["code"], parseCommon);
	if (commons.kind === "error") {
		return commons;
	}
	const found = new Map(
		commons.value.map((common) => [common.code, common]),
	);
	const missing = STAT_CODES.filter((code) => !found.has(code));
	if (missing.length > 0) {
		return tableError("stats", null, {
			kind: "missing-rows",
			rows: missing,
		});
	}
	const thresholds = parseRows(
		"thresholds",
		rows.thresholds,
		["stat", "code"],
		parseThreshold,
	);
	if (thresholds.kind === "error") {
		return thresholds;
	}
	const points = checkThresholds(commons.value, thresholds.value);
	return points.kind === "error"
		? points
		: { kind: "ok", value: combine(commons.value, points.value) };
}

// Every code of every stat was checked, which the types cannot see.
function combine(
	commons: readonly Common[],
	thresholds: Readonly<Record<StatCode, Points>>,
): Stats {
	return Object.fromEntries(
		commons.map((common) => [
			common.code,
			{ ...common, thresholds: thresholds[common.code] },
		]),
	) as unknown as Stats;
}

function parseCommon(row: Row): RowResult<Common> {
	const { code, enabled } = row;
	const name = (row.name ?? "").trim();
	if (!isOneOf(STAT_CODES, code)) {
		return bad("code", { kind: "one-of", values: STAT_CODES });
	}
	if (name === "" || name.length > MAX_NAME) {
		return bad("name", { kind: "short-text", max: MAX_NAME });
	}
	const unit = (row.unit ?? "").trim();
	if (unit === "" || unit.length > MAX_UNIT) {
		return bad("unit", { kind: "short-text", max: MAX_UNIT });
	}
	if (!isOneOf(YES_NO, enabled)) {
		return bad("enabled", { kind: "one-of", values: YES_NO });
	}
	const decimals = integerCell(row, "decimals", 0, MAX_DECIMALS);
	if (decimals.kind === "error") {
		return decimals;
	}
	const range = parseRange(row);
	if (range.kind === "error") {
		return range;
	}
	const rates = parseRates(row);
	if (rates.kind === "error") {
		return rates;
	}
	const pull = integerCell(row, "pull", 0, MAX_PULL);
	if (pull.kind === "error") {
		return pull;
	}
	return good({
		code,
		name,
		unit,
		decimals: decimals.value,
		pull: pull.value,
		enabled: enabled === "yes",
		...range.value,
		rates: rates.value,
	});
}

type Range = Pick<Common, "min" | "max" | "start" | "respawn">;

function parseRange(row: Row): RowResult<Range> {
	const min = integerCell(row, "min", 0, MAX_POINTS - MIN_RANGE);
	if (min.kind === "error") {
		return min;
	}
	const max = integerCell(row, "max", min.value + MIN_RANGE, MAX_POINTS);
	if (max.kind === "error") {
		return max;
	}
	const inside = (column: string) =>
		integerCell(row, column, min.value, max.value);
	const start = inside("start");
	if (start.kind === "error") {
		return start;
	}
	const respawn = row.respawn ? inside("respawn") : good(null);
	if (respawn.kind === "error") {
		return respawn;
	}
	return good({
		min: min.value,
		max: max.value,
		start: start.value,
		respawn: respawn.value,
	});
}

function parseRates(row: Row): RowResult<Readonly<Record<Activity, number>>> {
	const rates: [Activity, number][] = [];
	for (const activity of ACTIVITIES) {
		const rate = decimalCell(row, activity, -MAX_RATE, MAX_RATE);
		if (rate.kind === "error") {
			return rate;
		}
		rates.push([activity, rate.value]);
	}
	return good(Object.fromEntries(rates) as Record<Activity, number>);
}

function parseThreshold(row: Row): RowResult<Threshold> {
	const { stat, code } = row;
	if (!isOneOf(LIMITED, stat)) {
		return bad("stat", { kind: "one-of", values: LIMITED });
	}
	const codes: readonly string[] = STAT_THRESHOLDS[stat];
	if (!isOneOf(codes, code)) {
		return bad("code", { kind: "one-of", values: codes });
	}
	const points = integerCell(row, "points", 0, MAX_POINTS);
	return points.kind === "error"
		? points
		: good({ stat, code, points: points.value });
}

// Each one above the one before it: the dead must be under the faint line.
function checkThresholds(
	commons: readonly Common[],
	thresholds: readonly Threshold[],
): TableResult<StatTable, Readonly<Record<StatCode, Points>>> {
	const checked = mapStats((): Record<string, number> => ({}));
	for (const common of commons) {
		const stat = common.code;
		let min = lowest(common);
		for (const code of STAT_THRESHOLDS[stat]) {
			const row = thresholds.findIndex(
				(entry) =>
					entry.stat === stat &&
					entry.code === code,
			);
			const points = thresholds[row]?.points;
			if (points === undefined) {
				return tableError("thresholds", null, {
					kind: "missing-rows",
					rows: [`${stat} ${code}`],
				});
			}
			const max = highest(common, code);
			if (points < min || points > max) {
				return tableError(
					"thresholds",
					{ row, column: "points" },
					{ kind: "integer", min, max },
				);
			}
			checked[stat][code] = points;
			min = points + 1;
		}
	}
	return { kind: "ok", value: checked };
}

// A new body must be fine, and one out of the hospital too.
function lowest({ code, min, start, respawn }: Common): number {
	return RISING.includes(code) ? Math.max(start, respawn ?? 0) + 1 : min;
}

// A new body must be awake, and one out of the hospital too.
function highest({ max, start, respawn }: Common, code: string): number {
	return code === "wake" ? Math.min(start, respawn ?? max) : max;
}
