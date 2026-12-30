import {
	type Body,
	STATS,
	type Stat,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import { pendingParts } from "./digestion.ts";
import type { Moment } from "./rates.ts";
import { nextStats } from "./step.ts";

export type Trend = "up" | "down" | "still";

export type Gauge = {
	readonly stat: Stat;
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
): readonly Gauge[] {
	const next = nextStats(body, moment, units);
	return STATS.map((stat) => {
		const change = next[stat] - body[stat];
		return {
			stat,
			points: toWholePoints(body[stat]),
			trend: trendOf(change),
			parts: body[stat],
			perMinute: (change * UNITS_PER_MINUTE) / units,
			pending: pendingParts(body, stat),
		};
	});
}

function trendOf(change: number): Trend {
	if (change > 0) {
		return "up";
	}
	return change < 0 ? "down" : "still";
}
