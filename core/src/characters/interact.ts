import {
	addInjury,
	type BodyPart,
	faintOf,
	isWeak,
	MAX_INJURIES,
	pointsOf,
	type Rating,
	type Stats,
} from "../health/index.ts";
import { unreachable } from "../shared/index.ts";
import { type Action, distance } from "../space/index.ts";
import { type ActContext, type ActError, act, getUp } from "./act.ts";
import type { Character } from "./character.ts";
import { type Done, payStamina } from "./effort.ts";
import type { EventBody } from "./events.ts";

// What one character does to another.
export type Interaction = { kind: "hit"; part: BodyPart } | { kind: "revive" };

export type InteractError =
	| { kind: "on-self" }
	| { kind: "other-place"; target: string }
	| { kind: "target-dead"; target: string }
	| ActError;

export type InteractResult =
	| { kind: "ok"; actor: Done; target: Done }
	| { kind: "error"; error: InteractError };

export type InteractContext = ActContext & {
	readonly ratings: readonly Rating[];
};

// Strength 50 makes a hit that bleeds 2 points a minute, 99 makes 4.
const STRENGTH_PER_BLEED = 25;

export function interact(
	actor: Character,
	target: Character,
	action: Interaction,
	context: InteractContext,
): InteractResult {
	const { stats, space } = context;
	const error =
		actorProblem(actor, stats) ??
		reachProblem(actor, target, space.actions[action.kind]);
	if (error !== null) {
		return fail(error);
	}
	switch (action.kind) {
		case "hit":
			return hit(actor, target, action.part, context);
		case "revive":
			return revive(actor, target, context);
		default:
			return unreachable(action);
	}
}

function actorProblem(actor: Character, stats: Stats): InteractError | null {
	if (actor.life.kind === "dead") {
		return { kind: "dead" };
	}
	if (faintOf(actor.body, stats) !== null) {
		return { kind: "unconscious" };
	}
	return actor.activity === "sleep" ? { kind: "asleep" } : null;
}

function reachProblem(
	actor: Character,
	target: Character,
	{ range }: Action,
): InteractError | null {
	const { name } = target;
	if (actor.id === target.id) {
		return { kind: "on-self" };
	}
	if (actor.position.place !== target.position.place) {
		return { kind: "other-place", target: name };
	}
	const away = distance(actor.position, target.position);
	return away > range
		? { kind: "too-far", target: name, distance: away, range }
		: null;
}

function hit(
	actor: Character,
	target: Character,
	part: BodyPart,
	context: InteractContext,
): InteractResult {
	const { stats, space, minute } = context;
	if (target.life.kind === "dead") {
		return fail({ kind: "target-dead", target: target.name });
	}
	if (isWeak(actor.body, stats)) {
		return fail({ kind: "too-weak" });
	}
	if (target.body.injuries.length >= MAX_INJURIES) {
		return fail({ kind: "too-many-injuries", max: MAX_INJURIES });
	}
	const paid = payStamina(actor, space.actions.hit.stamina, stats);
	if (paid === null) {
		return fail({ kind: "no-stamina" });
	}
	const woken = wakeUp(target, minute);
	const { body } = woken.character;
	const bleed = bleedOfHit(actor, context);
	const injuries = addInjury(body.injuries, part, bleed);
	return {
		kind: "ok",
		actor: {
			...paid,
			events: [
				{ kind: "hit", target: target.id },
				...paid.events,
			],
		},
		target: {
			character: {
				...woken.character,
				body: { ...body, injuries },
			},
			events: [
				{ kind: "hit-by", attacker: actor.id },
				{ kind: "injured", part, bleed },
				...woken.events,
			],
		},
	};
}

function wakeUp(target: Character, minute: number): Done {
	return target.activity === "sleep"
		? getUp(target, minute)
		: { character: target, events: [] };
}

function bleedOfHit(
	{ body, height }: Character,
	{ stats, ratings }: InteractContext,
): number {
	const strength = pointsOf("strength", body, height, stats, ratings);
	return Math.max(1, Math.round(strength / STRENGTH_PER_BLEED));
}

function revive(
	actor: Character,
	target: Character,
	context: InteractContext,
): InteractResult {
	if (target.life.kind === "dead") {
		return fail({ kind: "target-dead", target: target.name });
	}
	const { stats, space } = context;
	const { stamina } = space.actions.revive;
	const paid = payStamina(actor, stamina, stats);
	if (paid === null) {
		return fail({ kind: "no-stamina" });
	}
	const helped = act(target, { kind: "revive" }, context);
	if (helped.kind === "error") {
		return helped;
	}
	const events: readonly EventBody[] = [
		{ kind: "helped", target: target.id },
		...paid.events,
	];
	return { kind: "ok", actor: { ...paid, events }, target: helped };
}

function fail(error: InteractError): { kind: "error"; error: InteractError } {
	return { kind: "error", error };
}
