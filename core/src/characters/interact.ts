import {
	addInjury,
	addMeal,
	type BodyPart,
	exert,
	faintOf,
	isWeak,
	MAX_BLEED,
	MAX_INJURIES,
	pointsOf,
	type Rating,
	type Stats,
	viewEffects,
} from "../health/index.ts";
import type { Interaction, InteractionRule } from "../interactions/index.ts";
import {
	type Ability,
	type Consumable,
	consumableOf,
	type Item,
} from "../items/index.ts";
import { unreachable } from "../shared/index.ts";
import { distance, stepAway } from "../space/index.ts";
import { type ActError, getUp, reviveBody } from "./act.ts";
import type { Character } from "./character.ts";
import type { Done } from "./events.ts";

export type InteractError =
	| {
			kind: "unknown-interaction";
			code: string;
			known: readonly string[];
	  }
	// Missing where the effect needs it, or given where it does not.
	| { kind: "needs-item"; interaction: string }
	| { kind: "takes-no"; what: "item" | "part"; interaction: string }
	| { kind: "unknown-item"; code: string }
	| { kind: "not-usable"; item: string }
	| { kind: "full"; item: string }
	| { kind: "on-self" }
	// Millimeters.
	| { kind: "too-far"; target: string; distance: number; range: number }
	| { kind: "target-dead"; target: string }
	| { kind: "target-not-awake"; target: string }
	| ActError;

export type InteractContext = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly interactions: readonly InteractionRule[];
	// Game minutes since the start of the world.
	readonly minute: number;
};

type Outcome<T> =
	| ({ readonly kind: "ok" } & T)
	| { readonly kind: "error"; readonly error: InteractError };
// changed: the actor first, then the target if it is somebody else.
export type InteractResult = Outcome<{ readonly changed: readonly Done[] }>;

// Strength 50 makes a plain punch that bleeds 2 points a minute, 99 makes 4.
const STRENGTH_PER_BLEED = 25;

// The checks and the price are the same for all. Only the effect differs.
export function interact(
	actor: Character,
	target: Character,
	interaction: Interaction,
	context: InteractContext,
): InteractResult {
	const { code } = interaction;
	const rule = context.interactions.find((entry) => entry.code === code);
	if (rule === undefined) {
		const known = context.interactions.map((entry) => entry.code);
		return fail({ kind: "unknown-interaction", code, known });
	}
	const error =
		requestProblem(interaction, rule) ??
		actorProblem(actor, context.stats) ??
		targetProblem(actor, target, rule);
	if (error !== null) {
		return fail(error);
	}
	const paid = pay(actor, rule, context.stats);
	if (paid === null) {
		return fail({ kind: "no-stamina" });
	}
	const isSelf = actor.id === target.id;
	const result = perform(
		paid.character,
		isSelf ? paid.character : target,
		{ ...interaction, effect: rule.effect },
		context,
	);
	if (result.kind === "error") {
		return result;
	}
	const { character, events } = result;
	return isSelf
		? ok([{ character, events: [...paid.events, ...events] }])
		: ok(tellBoth(rule, paid, result));
}

function perform(
	actor: Character,
	target: Character,
	{ effect, item, part }: Interaction & Pick<InteractionRule, "effect">,
	context: InteractContext,
): Outcome<Done> {
	switch (effect.kind) {
		case "none":
			return done(target);
		case "use_item":
			return useItem(target, item ?? "", context);
		case "push":
			return push(actor, target, effect.distance, context);
		case "injure":
			return injure(
				actor,
				target,
				part ?? "torso",
				effect.force,
				context,
			);
		case "revive":
			return faintOf(target.body, context.stats) === null
				? fail({ kind: "not-unconscious" })
				: reviveBody(target);
		default:
			return unreachable(effect);
	}
}

function requestProblem(
	{ item, part }: Interaction,
	{ code, effect }: InteractionRule,
): InteractError | null {
	if (effect.kind === "use_item" && item === null) {
		return { kind: "needs-item", interaction: code };
	}
	if (effect.kind !== "use_item" && item !== null) {
		return { kind: "takes-no", what: "item", interaction: code };
	}
	return effect.kind !== "injure" && part !== null
		? { kind: "takes-no", what: "part", interaction: code }
		: null;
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

function targetProblem(
	actor: Character,
	target: Character,
	{ effect, range }: InteractionRule,
): InteractError | null {
	if (actor.id === target.id) {
		return effect.kind === "use_item" ? null : { kind: "on-self" };
	}
	const { name } = target;
	const away = distance(actor.position, target.position);
	if (away > range) {
		return { kind: "too-far", target: name, distance: away, range };
	}
	return target.life.kind === "dead"
		? { kind: "target-dead", target: name }
		: null;
}

// null: not enough stamina.
function pay(
	actor: Character,
	{ staminaCost }: InteractionRule,
	stats: Stats,
): Done | null {
	const tired = exert(actor.body, staminaCost, stats);
	return tired === null
		? null
		: {
				character: { ...actor, body: tired.body },
				events: tired.emptied.map((stat) => ({
					kind: "empty" as const,
					stat,
				})),
			};
}

function tellBoth(
	{ code }: InteractionRule,
	actor: Done,
	target: Done,
): readonly Done[] {
	return [
		{
			...actor,
			events: [
				{
					kind: "did",
					interaction: code,
					to: target.character.id,
				},
				...actor.events,
			],
		},
		{
			...target,
			events: [
				{
					kind: "got",
					interaction: code,
					from: actor.character.id,
				},
				...target.events,
			],
		},
	];
}

function useItem(
	target: Character,
	code: string,
	context: InteractContext,
): Outcome<Done> {
	const item = context.items.find((entry) => entry.code === code);
	if (item === undefined) {
		return fail({ kind: "unknown-item", code });
	}
	const ability: Ability | undefined = consumableOf(item);
	if (ability === undefined) {
		return fail({ kind: "not-usable", item: code });
	}
	switch (ability.kind) {
		case "consumable":
			return consume(target, code, ability, context);
		default:
			return unreachable(ability.kind);
	}
}

function consume(
	target: Character,
	code: string,
	{ effects, minutes }: Consumable,
	{ stats }: InteractContext,
): Outcome<Done> {
	const { name, activity } = target;
	if (activity === "sleep" || faintOf(target.body, stats) !== null) {
		return fail({ kind: "target-not-awake", target: name });
	}
	const result = addMeal(target.body, { code, minutes, effects }, stats);
	return result.kind === "full"
		? fail({ kind: "full", item: code })
		: done({ ...target, body: result.body }, [
				{
					kind: "used",
					item: code,
					effects: viewEffects(effects, stats),
				},
			]);
}

function push(
	actor: Character,
	target: Character,
	distance: number,
	{ stats, minute }: InteractContext,
): Outcome<Done> {
	if (isWeak(actor.body, stats)) {
		return fail({ kind: "too-weak" });
	}
	const { character, events } = startle(target, minute);
	const position = stepAway(target.position, actor.position, distance);
	return done({ ...character, position }, events);
}

function injure(
	actor: Character,
	target: Character,
	part: BodyPart,
	force: number,
	context: InteractContext,
): Outcome<Done> {
	if (isWeak(actor.body, context.stats)) {
		return fail({ kind: "too-weak" });
	}
	if (target.body.injuries.length >= MAX_INJURIES) {
		return fail({ kind: "too-many-injuries", max: MAX_INJURIES });
	}
	const { character, events } = startle(target, context.minute);
	const { body } = character;
	const bleed = bleedOf(actor, force, context);
	const injuries = addInjury(body.injuries, part, bleed);
	return done({ ...character, body: { ...body, injuries } }, [
		{ kind: "injured", part, bleed },
		...events,
	]);
}

// A sleeper wakes up. An unconscious one does not.
function startle(target: Character, minute: number): Done {
	return target.activity === "sleep"
		? getUp(target, minute)
		: { character: target, events: [] };
}

function bleedOf(
	{ body, height }: Character,
	force: number,
	{ stats, ratings }: InteractContext,
): number {
	const strength = pointsOf("strength", body, height, stats, ratings);
	const bleed = Math.round((strength / STRENGTH_PER_BLEED) * force);
	return Math.min(MAX_BLEED, Math.max(1, bleed));
}

function done(
	character: Character,
	events: Done["events"] = [],
): Outcome<Done> {
	return { kind: "ok", character, events };
}

function ok(changed: readonly Done[]): InteractResult {
	return { kind: "ok", changed };
}

function fail(error: InteractError): { kind: "error"; error: InteractError } {
	return { kind: "error", error };
}
