import type { Character } from "../characters/index.ts";
import { type Gauge, gauges } from "../health/index.ts";
import { minuteAt } from "../time/index.ts";
import { unitsPerTick } from "./advance.ts";
import type { Settings } from "./settings.ts";

// The rates shown are those of the next tick.
export function currentGauges(
	character: Character,
	time: number,
	settings: Pick<Settings, "tickRate" | "clock">,
): readonly Gauge[] {
	const { activity, body, life } = character;
	const units = unitsPerTick(settings);
	const minute = minuteAt(time + units, settings.clock);
	const aided = life.kind === "unconscious" && life.aided;
	const shown = gauges(body, { activity, minute, aided }, units);
	// The dead stand still.
	return life.kind === "dead"
		? shown.map((gauge) => ({
				...gauge,
				trend: "still",
				perMinute: 0,
			}))
		: shown;
}
