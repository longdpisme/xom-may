import { addMeal, faintOf, viewEffects } from "../health/index.ts";
import { type Consumable, consumableOf } from "../items/index.ts";
import {
	insideOf,
	itemOf,
	removeThing,
	type ThingRef,
	withinReach,
} from "../things/index.ts";
import type { Character } from "./character.ts";
import type { Done } from "./events.ts";
import { pick } from "./find-thing.ts";
import {
	done,
	type Effected,
	fail,
	type InteractContext,
	type Outcome,
} from "./outcome.ts";

// Using food up is the only way to use an item so far.
export function useItem(
	actor: Character,
	target: Character,
	ref: ThingRef,
	range: number,
	context: InteractContext,
): Outcome<Effected> {
	const { things, items } = context;
	const picked = pick(withinReach(things, actor, range), ref, context);
	if (picked.kind === "error") {
		return picked;
	}
	const { thing } = picked;
	const { code } = ref;
	const ability = consumableOf(itemOf(items, code));
	if (ability === undefined) {
		return fail({ kind: "not-usable", item: code });
	}
	if (insideOf(things, thing.id).length > 0) {
		return fail({ kind: "not-empty", item: code });
	}
	const eaten = consume(target, code, ability, context);
	return eaten.kind === "error"
		? eaten
		: {
				...eaten,
				things: removeThing(things, thing.id),
				item: code,
				into: null,
			};
}

function consume(
	target: Character,
	code: string,
	{ effects, digestTime }: Consumable,
	{ stats }: InteractContext,
): Outcome<Done> {
	const { name, activity } = target;
	if (activity === "sleep" || faintOf(target.body, stats) !== null) {
		return fail({ kind: "target-not-awake", target: name });
	}
	const result = addMeal(
		target.body,
		{ code, digestTime, effects },
		stats,
	);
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
