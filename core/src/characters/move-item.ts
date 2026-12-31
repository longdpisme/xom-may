import { faintOf, type Stats } from "../health/index.ts";
import type { Destination, Interaction } from "../interactions/index.ts";
import { containerOf } from "../items/index.ts";
import { unreachable } from "../shared/index.ts";
import {
	carriedBy,
	chainOf,
	findSpot,
	heldBy,
	insideOf,
	isCarriedBy,
	itemOf,
	kilograms,
	MAX_HELD,
	matches,
	moveThing,
	type Place,
	type Thing,
	type ThingRef,
	type Things,
	totalWeight,
	weightOf,
	withinReach,
} from "../things/index.ts";
import type { Character } from "./character.ts";
import { pick } from "./find-thing.ts";
import { carryLimit } from "./load.ts";
import {
	type Effected,
	fail,
	type InteractContext,
	type MoveError,
	type Outcome,
} from "./outcome.ts";

type Move = Pick<Interaction, "code" | "into" | "at" | "turn"> & {
	readonly item: ThingRef;
	readonly destination: Destination;
	// Millimeters.
	readonly range: number;
};
type CarryContext = Pick<
	InteractContext,
	"things" | "items" | "stats" | "ratings"
>;
type Goal = { readonly place: Place; readonly into: string | null };

// target: the actor when nobody else is named. Somebody else is either
// given the thing, or has it taken away.
export function moveItem(
	actor: Character,
	target: Character,
	move: Move,
	context: InteractContext,
): Outcome<Effected> {
	const isOther = actor.id !== target.id;
	const isGift = move.destination === "target";
	const awake = isAwake(target, context.stats);
	if (isGift && !awake) {
		return fail({ kind: "target-not-awake", target: target.name });
	}
	if (isOther && !isGift && awake) {
		return fail({ kind: "target-awake", target: target.name });
	}
	const { things } = context;
	const source =
		isOther && !isGift
			? carriedBy(things, target.id)
			: withinReach(things, actor, move.range).filter(
					(thing) =>
						!isThere(
							thing,
							actor.id,
							move.destination,
						),
				);
	const picked = pick(source, move.item, context);
	if (picked.kind === "error") {
		return picked;
	}
	const { thing } = picked;
	const goal = goalOf(actor, target, thing, move, context);
	return goal.kind === "error"
		? goal
		: {
				kind: "ok",
				character: target,
				events: [],
				things: moveThing(things, thing.id, goal.place),
				item: thing.item,
				into: goal.into,
			};
}

// Moving it there would change nothing: look for another one.
function isThere(
	{ place }: Thing,
	actor: number,
	destination: Destination,
): boolean {
	switch (destination) {
		case "hand":
			return place.kind === "held" && place.by === actor;
		case "ground":
			return place.kind === "ground";
		case "inside":
		case "target":
			return false;
		default:
			return unreachable(destination);
	}
}

function goalOf(
	actor: Character,
	target: Character,
	thing: Thing,
	move: Move,
	context: InteractContext,
): Outcome<Goal> {
	switch (move.destination) {
		case "hand":
			return toHand(actor, thing, context);
		case "target":
			return toHand(target, thing, context);
		case "ground": {
			const at = actor.position;
			return goal({ kind: "ground", at });
		}
		case "inside":
			return toInside(actor, thing, move, context);
		default:
			return unreachable(move.destination);
	}
}

function toHand(
	person: Character,
	thing: Thing,
	context: InteractContext,
): Outcome<Goal> {
	const problem = holdProblem(person, thing, context);
	return problem === null
		? goal({ kind: "held", by: person.id })
		: fail(problem);
}

export function holdProblem(
	person: Character,
	thing: Thing,
	context: CarryContext,
): MoveError | null {
	return heldBy(context.things, person.id).length >= MAX_HELD
		? { kind: "hands-full", person: person.name, max: MAX_HELD }
		: weightProblem(person, thing, context);
}

// What the person already carries weighs the same in another place.
function weightProblem(
	person: Character,
	thing: Thing,
	context: CarryContext,
): MoveError | null {
	const { things, items } = context;
	if (isCarriedBy(things, person.id, thing)) {
		return null;
	}
	const carried = totalWeight(things, items, heldBy(things, person.id));
	const total = kilograms(carried + weightOf(things, items, thing));
	const max = carryLimit(person, context);
	return total > max
		? { kind: "too-heavy", person: person.name, total, max }
		: null;
}

function toInside(
	actor: Character,
	thing: Thing,
	{ code, into, at, turn, range }: Move,
	context: InteractContext,
): Outcome<Goal> {
	const { things, items } = context;
	if (into === null) {
		return fail({ kind: "needs-into", interaction: code });
	}
	const near = withinReach(things, actor, range);
	const isOutside = (box: Thing) =>
		!chainOf(things, box).some(({ id }) => id === thing.id);
	const picked = pick(near.filter(isOutside), into, context);
	if (picked.kind === "error") {
		return near.some((box) => matches(box, into))
			? fail({ kind: "inside-itself", item: into.code })
			: picked;
	}
	const box = picked.thing;
	const item = itemOf(items, box.item);
	const { name } = item;
	const grid = containerOf(item);
	if (grid === undefined) {
		return fail({ kind: "not-container", item: name });
	}
	const problem =
		loadProblem(box, thing, context) ??
		(isCarriedBy(things, actor.id, box)
			? weightProblem(actor, thing, context)
			: null);
	if (problem !== null) {
		return fail(problem);
	}
	const spot = findSpot(
		things,
		items,
		thing,
		{ ...grid, id: box.id },
		{ at, turn },
	);
	return spot === null
		? fail({ kind: "no-room", item: name })
		: goal(
				{ kind: "inside", container: box.id, ...spot },
				box.item,
			);
}

// A bag in a bag loads both.
function loadProblem(
	box: Thing,
	thing: Thing,
	{ things, items }: InteractContext,
): MoveError | null {
	const already = chainOf(things, thing).map(({ id }) => id);
	const weight = weightOf(things, items, thing);
	const problems = chainOf(things, box)
		.filter(({ id }) => !already.includes(id))
		.flatMap((outer): readonly MoveError[] => {
			const item = itemOf(items, outer.item);
			const max = containerOf(item)?.maxLoad ?? 0;
			const inside: Things = insideOf(things, outer.id);
			const total = kilograms(
				totalWeight(things, items, inside) + weight,
			);
			return total > max
				? [
						{
							kind: "too-heavy-inside",
							item: item.name,
							total,
							max,
						},
					]
				: [];
		});
	return problems[0] ?? null;
}

function isAwake(person: Character, stats: Stats): boolean {
	return (
		person.life.kind === "alive" &&
		person.activity !== "sleep" &&
		faintOf(person.body, stats) === null
	);
}

function goal(place: Place, into: string | null = null): Outcome<Goal> {
	return { kind: "ok", place, into };
}
