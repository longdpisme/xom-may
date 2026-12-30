import type { Character } from "../characters/index.ts";
import type {
	Activity,
	BodyPart,
	Cause,
	NeedStat,
	Physique,
	Stat,
} from "../health/index.ts";
import { type Clock, type ClockSettings, clockAt } from "../time/index.ts";

export type World = {
	readonly time: number;
	readonly characters: readonly Character[];
};

export type EventBody =
	| { kind: "created" }
	| { kind: "consumed"; item: string; food: number; water: number }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "out-of-stamina"; to: "walk" | "stand" }
	| { kind: "too-weak" }
	| { kind: "injured"; part: BodyPart; bleed: number }
	| { kind: "bandaged"; part: BodyPart }
	| { kind: "healed"; part: BodyPart }
	| { kind: "fainted"; cause: Cause }
	| { kind: "aided" }
	| { kind: "came-to" }
	| { kind: "died"; cause: Cause }
	| { kind: "respawned" }
	| { kind: "physique"; to: Physique }
	| { kind: "sleep-window"; start: number }
	| { kind: "empty"; stat: NeedStat }
	| { kind: "stat-set"; stat: Stat; points: number }
	| { kind: "reset" };

export type WorldEvent = {
	readonly time: number;
	readonly char: number;
	readonly name: string;
	readonly body: EventBody;
};

export function createWorld(): World {
	return { time: 0, characters: [] };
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
