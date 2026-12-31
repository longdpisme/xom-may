import type { Character } from "../characters/index.ts";
import { type Gauge, gauges } from "../health/index.ts";
import { minuteAt } from "../time/index.ts";
import { unitsPerTick } from "./advance.ts";
import type { Rules } from "./commands.ts";

// The rates shown are those of the next tick.
export function currentGauges(
	character: Character,
	time: number,
	{ stats, settings }: Pick<Rules, "stats" | "settings">,
): readonly Gauge[] {
	const { activity, body, life } = character;
	const units = unitsPerTick(settings);
	const minute = minuteAt(time + units, settings.clock);
	const reviving = life.kind === "unconscious" && life.reviving;
	const shown = gauges(
		body,
		{ activity, minute, reviving },
		units,
		stats,
	);
	// The dead stand still.
	return life.kind === "dead"
		? shown.map((gauge) => ({
				...gauge,
				trend: "still",
				perMinute: 0,
			}))
		: shown;
}
