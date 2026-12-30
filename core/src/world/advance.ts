import type { Character } from "../characters/index.ts";
import { step, UNITS_PER_SECOND } from "../health/index.ts";
import type { Settings } from "./settings.ts";
import {
	type EventBody,
	toEvents,
	type World,
	type WorldEvent,
} from "./world.ts";

export type AdvanceResult = {
	readonly world: World;
	readonly events: readonly WorldEvent[];
};

export function unitsPerTick(settings: Pick<Settings, "tickRate">): number {
	return UNITS_PER_SECOND / settings.tickRate;
}

export function advance(
	world: World,
	settings: Pick<Settings, "tickRate">,
	ticks: number,
): AdvanceResult {
	const units = unitsPerTick(settings);
	const events: WorldEvent[] = [];
	let { time, characters } = world;
	for (let i = 0; i < ticks; i++) {
		time += units;
		characters = characters.map((character) => {
			const result = tick(character, units);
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

function tick(
	character: Character,
	units: number,
): { character: Character; events: readonly EventBody[] } {
	const { body, digested, emptied } = step(
		character.body,
		character.activity,
		units,
	);
	const exhausted = character.activity === "run" && body.stamina === 0;
	const events: EventBody[] = [
		...digested.map((item) => ({
			kind: "digested" as const,
			item,
		})),
		...emptied.map((stat) => ({ kind: "empty" as const, stat })),
	];
	if (exhausted) {
		events.push({ kind: "out-of-stamina" });
	}
	const activity = exhausted ? "walk" : character.activity;
	return { character: { ...character, activity, body }, events };
}
