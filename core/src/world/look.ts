import { type Character, loadOf } from "../characters/index.ts";
import { type Gauge, gauges } from "../health/index.ts";
import { heldBy, totalWeight } from "../things/index.ts";
import { minuteAt } from "../time/index.ts";
import { unitsPerTick } from "./advance.ts";
import type { Rules } from "./commands.ts";
import type { World } from "./world.ts";

// Grams, with all that is in the bags.
export function carriedWeight(
	{ things }: Pick<World, "things">,
	{ items }: Pick<Rules, "items">,
	{ id }: Character,
): number {
	return totalWeight(things, items, heldBy(things, id));
}

// Percent of the most this character can carry.
export function currentLoad(
	world: Pick<World, "things">,
	rules: Rules,
	character: Character,
): number {
	return loadOf(character, carriedWeight(world, rules, character), rules);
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
