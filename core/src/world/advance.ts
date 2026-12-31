import { type Character, loadOf, tick } from "../characters/index.ts";
import { UNITS_PER_SECOND } from "../health/index.ts";
import type { Item } from "../items/index.ts";
import { dropAll, heldBy, type Things, totalWeight } from "../things/index.ts";
import { minuteAt } from "../time/index.ts";
import type { Rules } from "./commands.ts";
import type { Settings } from "./settings.ts";
import { toEvents, type World, type WorldEvent } from "./world.ts";

export type AdvanceResult = {
	readonly world: World;
	readonly events: readonly WorldEvent[];
};

export function unitsPerTick(settings: Pick<Settings, "tickRate">): number {
	return UNITS_PER_SECOND / settings.tickRate;
}

export function advance(
	world: World,
	{ items, stats, ratings, settings }: Omit<Rules, "interactions">,
	ticks: number,
): AdvanceResult {
	const units = unitsPerTick(settings);
	const events: WorldEvent[] = [];
	let { time, characters, things } = world;
	let carried = weightsOf(characters, things, items);
	for (let i = 0; i < ticks; i++) {
		time += units;
		const now = time;
		const minute = minuteAt(time, settings.clock);
		let fallen = things;
		characters = characters.map((character) => {
			const { id, position } = character;
			const grams = carried.get(id) ?? 0;
			const load = loadOf(character, grams, {
				stats,
				ratings,
			});
			const result = tick(character, {
				units,
				time: now,
				minute,
				load,
				stats,
			});
			const isBack = result.events.some(
				({ kind }) => kind === "respawned",
			);
			// The body leaves, its things stay where it lay.
			if (isBack) {
				fallen = dropAll(fallen, id, position);
			}
			if (result.events.length > 0) {
				events.push(
					...toEvents(
						now,
						character,
						result.events,
					),
				);
			}
			return result.character;
		});
		if (fallen !== things) {
			things = fallen;
			carried = weightsOf(characters, things, items);
		}
	}
	return { world: { time, characters, things }, events };
}

// Grams, by character id. Only changes when things move.
function weightsOf(
	characters: readonly Character[],
	things: Things,
	items: readonly Item[],
): ReadonlyMap<number, number> {
	return new Map(
		characters.map(({ id }) => [
			id,
			totalWeight(things, items, heldBy(things, id)),
		]),
	);
}
