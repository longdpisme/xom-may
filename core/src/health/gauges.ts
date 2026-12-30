import {
	type Activity,
	type Body,
	STATS,
	type Stat,
	toWholePoints,
} from "./body.ts";
import { pendingParts } from "./digestion.ts";
import { nextValue, partsPerMinute } from "./step.ts";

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
	activity: Activity,
	units: number,
): readonly Gauge[] {
	return STATS.map((stat) => {
		const trend = trendOf(
			nextValue(body, activity, stat, units) - body[stat],
		);
		return {
			stat,
			points: toWholePoints(body[stat]),
			trend,
			parts: body[stat],
			perMinute:
				trend === "still"
					? 0
					: partsPerMinute(body, activity, stat),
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
