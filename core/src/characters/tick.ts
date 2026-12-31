import {
	type Activity,
	AILMENTS,
	type Body,
	faintOf,
	forgetSleep,
	has,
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
import { ORIGIN } from "../space/index.ts";
import type { Character } from "./character.ts";
import type { EventBody } from "./events.ts";

export type TickResult = {
	readonly character: Character;
	readonly events: readonly EventBody[];
};

export type TickContext = {
	readonly units: number;
	// At the end of this tick.
	readonly time: number;
	readonly minute: number;
	// Percent of the most the body can carry.
	readonly load: number;
	readonly stats: Stats;
};

export function tick(character: Character, context: TickContext): TickResult {
	switch (character.life.kind) {
		case "dead":
			return waitForRespawn(character, context);
		case "alive":
			return live(character, context);
		default:
			return unreachable(character.life);
	}
}

function waitForRespawn(
	character: Character,
	{ time, stats }: TickContext,
): TickResult {
	const life = nextLife(character.life, character.body, time, stats);
	return life.kind === "dead"
		? { character, events: [] }
		: {
				character: {
					...character,
					position: ORIGIN,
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
	{ units, time, minute, load, stats }: TickContext,
): TickResult {
	const { life } = character;
	const moment = { activity: character.activity, minute, load };
	const result = step(character.body, moment, units, stats);
	const { digested, healed, emptied } = result;
	const after = nextLife(life, result.body, time, stats);
	const isDown =
		after.kind === "dead" || faintOf(result.body, stats) !== null;
	const slowed = isDown
		? { activity: character.activity, events: [] }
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
		...faintEvents(character.body, result.body, after, stats),
		...deathEvents(after),
		...signEvents(character.body, result.body, stats),
	];
	const next = {
		...character,
		activity: slowed.activity,
		life: after,
		body: result.body,
	};
	return { character: lieDown(next, stats), events };
}

// Out of the conscious world: no activity, and this sleep is over.
export function lieDown(character: Character, stats: Stats): Character {
	const { life, body } = character;
	return life.kind === "alive" && faintOf(body, stats) === null
		? character
		: {
				...character,
				activity: "stand",
				body: {
					...body,
					rhythm: forgetSleep(body.rhythm),
				},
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

function deathEvents(after: Life): readonly EventBody[] {
	return after.kind === "dead"
		? [{ kind: "died", cause: after.cause }]
		: [];
}

export function faintEvents(
	before: Body,
	after: Body,
	life: Life,
	stats: Stats,
): readonly EventBody[] {
	const was = faintOf(before, stats);
	const is = faintOf(after, stats);
	if (life.kind === "dead" || (was === null) === (is === null)) {
		return [];
	}
	return is === null || is.cause === null
		? [{ kind: "came-to" }]
		: [{ kind: "fainted", cause: is.cause }];
}

// Physique, and what starts or ends, like being drunk.
export function signEvents(
	before: Body,
	after: Body,
	stats: Stats,
): readonly EventBody[] {
	const to = physique(after, stats);
	const shape: readonly EventBody[] =
		physique(before, stats) === to
			? []
			: [{ kind: "physique", to }];
	const changed = AILMENTS.filter(
		(ailment) =>
			has(before, stats, ailment) !==
			has(after, stats, ailment),
	).map((ailment) => ({
		kind: "ailment" as const,
		ailment,
		isOver: has(before, stats, ailment),
	}));
	return [...shape, ...changed];
}
