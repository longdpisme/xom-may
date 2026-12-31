import {
	type Activity,
	type Body,
	forgetSleep,
	isEmpty,
	isExhausted,
	isWeak,
	type Life,
	nextLife,
	physique,
	respawnBody,
	type Stats,
	step,
} from "../health/index.ts";
import { unreachable } from "../shared/index.ts";
import type { Character } from "./character.ts";
import type { EventBody } from "./events.ts";

export type TickResult = {
	readonly character: Character;
	readonly events: readonly EventBody[];
};

// time, minute: at the end of this tick.
export function tick(
	character: Character,
	units: number,
	time: number,
	minute: number,
	stats: Stats,
): TickResult {
	switch (character.life.kind) {
		case "dead":
			return waitForRespawn(character, time, stats);
		case "alive":
		case "unconscious":
			return live(character, units, time, minute, stats);
		default:
			return unreachable(character.life);
	}
}

function waitForRespawn(
	character: Character,
	time: number,
	stats: Stats,
): TickResult {
	const life = nextLife(character.life, character.body, time, stats);
	return life.kind === "dead"
		? { character, events: [] }
		: {
				character: {
					...character,
					activity: "stand",
					life,
					body: respawnBody(
						character.body,
						stats,
					),
				},
				events: [{ kind: "respawned" }],
			};
}

function live(
	character: Character,
	units: number,
	time: number,
	minute: number,
	stats: Stats,
): TickResult {
	const { life } = character;
	const reviving = life.kind === "unconscious" && life.reviving;
	const moment = { activity: character.activity, minute, reviving };
	const result = step(character.body, moment, units, stats);
	const { digested, healed, emptied } = result;
	const after = nextLife(life, result.body, time, stats);
	const falls = after.kind !== "alive";
	const slowed = falls
		? { activity: "stand" as const, events: [] }
		: slowDown(character.activity, result.body, stats);
	const events: EventBody[] = [
		...digested.map((item) => ({
			kind: "digested" as const,
			item,
		})),
		...healed.map(({ part }) => ({
			kind: "healed" as const,
			part,
		})),
		...emptied.map((stat) => ({ kind: "empty" as const, stat })),
		...slowed.events,
		...lifeEvents(life, after),
		...physiqueEvents(character.body, result.body, stats),
	];
	return {
		character: {
			...character,
			activity: slowed.activity,
			life: after,
			body: falls
				? {
						...result.body,
						rhythm: forgetSleep(
							result.body.rhythm,
						),
					}
				: result.body,
		},
		events,
	};
}

function slowDown(
	activity: Activity,
	body: Body,
	stats: Stats,
): { activity: Activity; events: readonly EventBody[] } {
	if (activity !== "run" && activity !== "train") {
		return { activity, events: [] };
	}
	if (isWeak(body, stats)) {
		return { activity: "walk", events: [{ kind: "too-weak" }] };
	}
	if (isExhausted(body, stats)) {
		return { activity: "walk", events: [{ kind: "too-tired" }] };
	}
	if (!isEmpty(body, stats, "stamina")) {
		return { activity, events: [] };
	}
	const to = activity === "run" ? "walk" : "stand";
	return { activity: to, events: [{ kind: "out-of-stamina", to }] };
}

function lifeEvents(before: Life, after: Life): readonly EventBody[] {
	if (before.kind === after.kind) {
		return [];
	}
	switch (after.kind) {
		case "alive":
			return [{ kind: "came-to" }];
		case "unconscious":
			return [{ kind: "fainted", cause: after.cause }];
		case "dead":
			return [{ kind: "died", cause: after.cause }];
		default:
			return unreachable(after);
	}
}

export function physiqueEvents(
	before: Body,
	after: Body,
	stats: Stats,
): readonly EventBody[] {
	const to = physique(after, stats);
	return physique(before, stats) === to ? [] : [{ kind: "physique", to }];
}
