import { type Body, shownPoints, UNITS_PER_MINUTE } from "./body.ts";
import { pendingParts } from "./digestion.ts";
import type { Moment } from "./rates.ts";
import { listStats, type StatCode, type Stats } from "./stats.ts";
import { nextValues } from "./step.ts";

export type Trend = "up" | "down" | "still";

export type Gauge = {
	readonly stat: StatCode;
	readonly name: string;
	readonly unit: string;
	readonly decimals: number;
	readonly min: number;
	readonly max: number;
	readonly points: number;
	readonly trend: Trend;
	readonly parts: number;
	readonly perMinute: number;
	readonly pending: number;
};

export function gauges(
	body: Body,
	moment: Moment,
	units: number,
	stats: Stats,
): readonly Gauge[] {
	const next = nextValues(body, moment, units, stats);
	return listStats(stats).map((stat) => {
		const { code, name, unit, decimals, min, max } = stat;
		const change = next[code] - body[code];
		return {
			stat: code,
			name,
			unit,
			decimals,
			min,
			max,
			points: shownPoints(body, stats, code),
			trend: trendOf(change),
			parts: body[code],
			perMinute: (change * UNITS_PER_MINUTE) / units,
			pending: pendingParts(body, code),
		};
	});
}

function trendOf(change: number): Trend {
	if (change > 0) {
		return "up";
	}
	return change < 0 ? "down" : "still";
}
