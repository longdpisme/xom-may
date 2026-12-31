import {
	addInjury,
	type BodyPart,
	exert,
	faintOf,
	isWeak,
	MAX_BLEED,
	MAX_INJURIES,
	pointsOf,
	type Stats,
} from "../health/index.ts";
import type {
	Interaction,
	InteractionEffect,
	InteractionRule,
} from "../interactions/index.ts";
import { unreachable } from "../shared/index.ts";
import { distance, stepAway } from "../space/index.ts";
import { heldBy, type Things, totalWeight } from "../things/index.ts";
import { getUp, reviveBody } from "./act.ts";
import type { Character } from "./character.ts";
import type { Done } from "./events.ts";
import { loadOf } from "./load.ts";
import { moveItem } from "./move-item.ts";
import {
	done,
	type Effected,
	type Extra,
	fail,
	type InteractContext,
	type InteractError,
	type Outcome,
} from "./outcome.ts";
import { useItem } from "./use-item.ts";

// changed: the actor first, then the target if it is somebody else.
export type InteractResult = Outcome<{
	readonly changed: readonly Done[];
	readonly things: Things;
}>;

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
		targetProblem(actor, target, rule, interaction);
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
		{ ...interaction, effect: rule.effect, range: rule.range },
		context,
	);
	if (result.kind === "error") {
		return result;
	}
	return ok(
		isSelf
			? [tellOne(rule, paid, result)]
			: tellBoth(rule, paid, result),
		result.things,
	);
}

type Performing = Interaction & Pick<InteractionRule, "effect" | "range">;

function perform(
	actor: Character,
	target: Character,
	doing: Performing,
	context: InteractContext,
): Outcome<Effected> {
	const { code, effect, range, item } = doing;
	switch (effect.kind) {
		case "use_item":
			return item === null
				? fail({
						kind: "needs-item",
						interaction: code,
					})
				: useItem(actor, target, item, range, context);
		case "move_item": {
			const { destination } = effect;
			return item === null
				? fail({
						kind: "needs-item",
						interaction: code,
					})
				: moveItem(
						actor,
						target,
						{ ...doing, item, destination },
						context,
					);
		}
		case "none":
		case "push":
		case "injure":
		case "revive": {
			const part = doing.part ?? "torso";
			const { things } = context;
			const result = touch(
				actor,
				target,
				effect,
				part,
				context,
			);
			return result.kind === "error"
				? result
				: { ...result, things, item: null, into: null };
		}
		default:
			return unreachable(effect);
	}
}

// What needs no item.
function touch(
	actor: Character,
	target: Character,
	effect: Exclude<
		InteractionEffect,
		{ kind: "use_item" } | { kind: "move_item" }
	>,
	part: BodyPart,
	context: InteractContext,
): Outcome<Done> {
	switch (effect.kind) {
		case "none":
			return done(target);
		case "push":
			return push(actor, target, effect.distance, context);
		case "injure":
			return injure(
				actor,
				target,
				part,
				effect.force,
				context,
			);
		case "revive": {
			if (faintOf(target.body, context.stats) === null) {
				return fail({ kind: "not-unconscious" });
			}
			return reviveBody(target);
		}
		default:
			return unreachable(effect);
	}
}

function requestProblem(
	{ item, part, into, at, turn }: Interaction,
	{ code, effect }: InteractionRule,
): InteractError | null {
	const takesItem =
		effect.kind === "use_item" || effect.kind === "move_item";
	const packs =
		effect.kind === "move_item" && effect.destination === "inside";
	const extras: readonly (readonly [Extra, unknown, boolean])[] = [
		["item", item, takesItem],
		["part", part, effect.kind === "injure"],
		["into", into, packs],
		["at", at, packs],
		["rot", turn, packs],
	];
	const extra = extras.find(
		([, value, isTaken]) => value !== null && !isTaken,
	);
	return extra === undefined
		? null
		: { kind: "takes-no", what: extra[0], interaction: code };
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
	{ code, effect, range }: InteractionRule,
	{ target: named }: Interaction,
): InteractError | null {
	const isGift =
		effect.kind === "move_item" && effect.destination === "target";
	const takesFromOther = effect.kind === "move_item" && !isGift;
	if (actor.id === target.id) {
		if (takesFromOther || effect.kind === "use_item") {
			return null;
		}
		return named === null
			? { kind: "needs-target", interaction: code }
			: { kind: "on-self" };
	}
	const { name } = target;
	const away = distance(actor.position, target.position);
	if (away > range) {
		return { kind: "too-far", target: name, distance: away, range };
	}
	return target.life.kind === "dead" && !takesFromOther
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

// Alone, only moving something needs a line of its own.
function tellOne(
	{ code, effect }: InteractionRule,
	paid: Done,
	{ character, events, item, into }: Effected,
): Done {
	const did =
		effect.kind === "move_item"
			? [
					{
						kind: "did" as const,
						interaction: code,
						to: null,
						item,
						into,
					},
				]
			: [];
	return { character, events: [...did, ...paid.events, ...events] };
}

function tellBoth(
	{ code }: InteractionRule,
	actor: Done,
	{ character, events, item, into }: Effected,
): readonly Done[] {
	return [
		{
			...actor,
			events: [
				{
					kind: "did",
					interaction: code,
					to: character.id,
					item,
					into,
				},
				...actor.events,
			],
		},
		{
			character,
			events: [
				{
					kind: "got",
					interaction: code,
					from: actor.character.id,
					item,
				},
				...events,
			],
		},
	];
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
	actor: Character,
	force: number,
	{ stats, ratings, items, things }: InteractContext,
): number {
	const { id, body, height } = actor;
	const grams = totalWeight(things, items, heldBy(things, id));
	const load = loadOf(actor, grams, { stats, ratings });
	const strength = pointsOf(
		"strength",
		body,
		height,
		load,
		stats,
		ratings,
	);
	const bleed = Math.round((strength / STRENGTH_PER_BLEED) * force);
	return Math.min(MAX_BLEED, Math.max(1, bleed));
}

function ok(changed: readonly Done[], things: Things): InteractResult {
	return { kind: "ok", changed, things };
}
