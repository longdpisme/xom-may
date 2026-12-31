import { tick } from "../characters/index.ts";
import { UNITS_PER_SECOND } from "../health/index.ts";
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
	{ stats, ratings, space, settings }: Omit<Rules, "items">,
	ticks: number,
): AdvanceResult {
	const units = unitsPerTick(settings);
	const events: WorldEvent[] = [];
	let { time, characters } = world;
	for (let i = 0; i < ticks; i++) {
		time += units;
		const now = time;
		const minute = minuteAt(time, settings.clock);
		characters = characters.map((character) => {
			const result = tick(character, {
				units,
				time: now,
				minute,
				stats,
				ratings,
				space,
			});
			if (result.events.length > 0) {
				events.push(
					...toEvents(
						time,
						character,
						result.events,
					),
				);
			}
			return result.character;
		});
	}
	return { world: { time, characters }, events };
}
