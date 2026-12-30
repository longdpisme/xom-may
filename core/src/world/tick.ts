import type { Character } from "../characters/index.ts";
import {
	type Activity,
	type Body,
	forgetSleep,
	isWeak,
	type Life,
	nextLife,
	physique,
	respawnBody,
	step,
} from "../health/index.ts";
import { unreachable } from "../shared/index.ts";
import type { EventBody } from "./world.ts";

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
): TickResult {
	switch (character.life.kind) {
		case "dead":
			return waitForRespawn(character, time);
		case "alive":
		case "unconscious":
			return live(character, units, time, minute);
		default:
			return unreachable(character.life);
	}
}

function waitForRespawn(character: Character, time: number): TickResult {
	const life = nextLife(character.life, character.body, time);
	return life.kind === "dead"
		? { character, events: [] }
		: {
				character: {
					...character,
					activity: "stand",
					life,
					body: respawnBody(character.body),
				},
				events: [{ kind: "respawned" }],
			};
}

function live(
	character: Character,
	units: number,
	time: number,
	minute: number,
): TickResult {
	const { life } = character;
	const aided = life.kind === "unconscious" && life.aided;
	const moment = { activity: character.activity, minute, aided };
	const result = step(character.body, moment, units);
	const { digested, healed, emptied } = result;
	const after = nextLife(life, result.body, time);
	const falls = after.kind !== "alive";
	const slowed = falls
		? { activity: "stand" as const, events: [] }
		: slowDown(character.activity, result.body);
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
		...physiqueEvents(character.body, result.body),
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
): { activity: Activity; events: readonly EventBody[] } {
	if (activity !== "run" && activity !== "train") {
		return { activity, events: [] };
	}
	if (isWeak(body)) {
		return { activity: "walk", events: [{ kind: "too-weak" }] };
	}
	if (body.stamina > 0) {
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
): readonly EventBody[] {
	const to = physique(after);
	return physique(before) === to ? [] : [{ kind: "physique", to }];
}
