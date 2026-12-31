import type { Character } from "../characters/index.ts";
import {
	type Cell,
	type Container,
	containerOf,
	type Item,
} from "../items/index.ts";
import { distance, type Point } from "../space/index.ts";
import {
	filledCells,
	heldBy,
	insideOf,
	itemOf,
	kilograms,
	type Thing,
	type Things,
	totalWeight,
	weightOf,
} from "../things/index.ts";
import { type Rules, reachingInteractions } from "./commands.ts";
import type { World } from "./world.ts";

export type NearPerson = {
	readonly id: number;
	readonly name: string;
	readonly position: Point;
	// Millimeters.
	readonly distance: number;
	// Codes of the interactions that reach this far.
	readonly inReach: readonly string[];
};

// Everybody else, seen from one character.
export function peopleAround(
	world: World,
	{ id, position: from }: Character,
	rules: Rules,
): readonly NearPerson[] {
	const interactions = reachingInteractions(rules);
	return world.characters
		.filter((other) => other.id !== id)
		.map(({ id, name, position }) => {
			const away = distance(from, position);
			return {
				id,
				name,
				position,
				distance: away,
				inReach: interactions
					.filter(({ range }) => away <= range)
					.map(({ code }) => code),
			};
		});
}

// Millimeters.
const VIEW_RANGE = 10_000;

export type ThingView = {
	readonly id: number;
	// Of its item.
	readonly code: string;
	readonly name: string;
	// Kilograms, with all that is inside.
	readonly weight: number;
	// The cells it fills in the container around it.
	readonly cells: readonly Cell[];
	readonly box: BoxView | null;
};
type BoxView = Container & {
	// Kilograms.
	readonly load: number;
	readonly inside: readonly ThingView[];
};

export function thingsAround(
	{ things }: World,
	{ id, position }: Character,
	items: readonly Item[],
): {
	readonly held: readonly ThingView[];
	// Millimeters away, the nearest first.
	readonly ground: readonly (ThingView & { readonly distance: number })[];
} {
	const view = (thing: Thing) => viewThing(things, items, thing);
	const ground = things.flatMap((thing) =>
		thing.place.kind === "ground"
			? [
					{
						...view(thing),
						distance: distance(
							position,
							thing.place.at,
						),
					},
				]
			: [],
	);
	return {
		held: heldBy(things, id).map(view),
		ground: ground
			.filter(({ distance }) => distance <= VIEW_RANGE)
			.sort((a, b) => a.distance - b.distance),
	};
}

function viewThing(
	things: Things,
	items: readonly Item[],
	thing: Thing,
): ThingView {
	const item = itemOf(items, thing.item);
	const box = containerOf(item);
	const inside = insideOf(things, thing.id);
	return {
		id: thing.id,
		code: item.code,
		name: item.name,
		weight: kilograms(weightOf(things, items, thing)),
		cells: filledCells(items, thing),
		box:
			box === undefined
				? null
				: {
						...box,
						load: kilograms(
							totalWeight(
								things,
								items,
								inside,
							),
						),
						inside: inside.map((entry) =>
							viewThing(
								things,
								items,
								entry,
							),
						),
					},
	};
}
