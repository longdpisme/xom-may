import { type Character, loadOf } from "../characters/index.ts";
import { type Gauge, gauges } from "../health/index.ts";
import { carriedWeight } from "../things/index.ts";
import { minuteAt } from "../time/index.ts";
import { unitsPerTick } from "./advance.ts";
import type { Rules } from "./rules.ts";
import type { World } from "./world.ts";

// Percent of the most this character can carry.
export function currentLoad(
	{ things }: Pick<World, "things">,
	rules: Rules,
	character: Character,
): number {
	const grams = carriedWeight(things, rules.items, character.id);
	return loadOf(character, grams, rules);
}

// The rates shown are those of the next tick.
export function currentGauges(
	world: World,
	rules: Rules,
	character: Character,
): readonly Gauge[] {
	const { stats, settings } = rules;
	const { activity, body, life } = character;
	const load = currentLoad(world, rules, character);
	const units = unitsPerTick(settings);
	const minute = minuteAt(world.time + units, settings.clock);
	const shown = gauges(body, { activity, minute, load }, units, stats);
	// The dead stand still.
	return life.kind === "dead"
		? shown.map((gauge) => ({
				...gauge,
				trend: "still",
				perMinute: 0,
			}))
		: shown;
}
