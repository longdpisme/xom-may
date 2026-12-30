import type { Activity, Body, NeedStat, Stat } from "./health/index.ts";

export type Character = {
	readonly id: string;
	readonly name: string;
	readonly activity: Activity;
	readonly body: Body;
};

export type World = {
	readonly time: number;
	readonly characters: readonly Character[];
};

export type EventBody =
	| { kind: "created" }
	| { kind: "consumed"; item: string; food: number; water: number }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "out-of-stamina" }
	| { kind: "empty"; stat: NeedStat }
	| { kind: "stat-set"; stat: Stat; points: number }
	| { kind: "reset" };

export type WorldEvent = {
	readonly time: number;
	readonly char: string;
	readonly name: string;
	readonly body: EventBody;
};

export function createWorld(): World {
	return { time: 0, characters: [] };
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
