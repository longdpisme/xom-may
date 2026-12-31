import type { Character, EventBody } from "../characters/index.ts";
import type { Things } from "../things/index.ts";
import { type Clock, type ClockSettings, clockAt } from "../time/index.ts";

export type World = {
	readonly time: number;
	readonly characters: readonly Character[];
	readonly things: Things;
};

export type WorldEvent = {
	readonly time: number;
	readonly char: number;
	readonly name: string;
	readonly body: EventBody;
};

export function createWorld(): World {
	return { time: 0, characters: [], things: [] };
}

export function clock(world: World, settings: ClockSettings): Clock {
	return clockAt(world.time, settings);
}

export function toEvents(
	time: number,
	character: Character,
	bodies: readonly EventBody[],
): readonly WorldEvent[] {
	return bodies.map((body) => ({
		time,
		char: character.id,
		name: character.name,
		body,
	}));
}
