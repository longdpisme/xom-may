import type { Cell, Turn } from "../items/index.ts";
import type { Point } from "../space/index.ts";

export const MAX_THINGS = 1000;
// One in each hand, whatever its size.
export const MAX_HELD = 2;

// Always in exactly one place.
export type Place =
	// by: a character id.
	| { readonly kind: "held"; readonly by: number }
	| { readonly kind: "ground"; readonly at: Point }
	// container: the id of another thing. at: where the top left corner
	// of the turned shape is.
	| {
			readonly kind: "inside";
			readonly container: number;
			readonly at: Cell;
			readonly turn: Turn;
	  };

// One real object. An item is only what its kind has in common.
export type Thing = {
	readonly id: number;
	// An item code.
	readonly item: string;
	readonly place: Place;
};
export type Things = readonly Thing[];

// How a command names one. id null: the first one found.
export type ThingRef = { readonly code: string; readonly id: number | null };

export function addThing(things: Things, item: string, place: Place): Things {
	const id =
		things.reduce((max, thing) => Math.max(max, thing.id), 0) + 1;
	return [...things, { id, item, place }];
}

export function moveThing(things: Things, id: number, place: Place): Things {
	return things.map((thing) =>
		thing.id === id ? { ...thing, place } : thing,
	);
}

export function removeThing(things: Things, id: number): Things {
	return things.filter((thing) => thing.id !== id);
}

// Everything in the hands falls, bags stay packed.
export function dropAll(things: Things, person: number, at: Point): Things {
	return things.map((thing) =>
		isHeldBy(thing, person)
			? { ...thing, place: { kind: "ground", at } }
			: thing,
	);
}

export function isHeldBy({ place }: Thing, person: number): boolean {
	return place.kind === "held" && place.by === person;
}

export function isIn({ place }: Thing, container: number): boolean {
	return place.kind === "inside" && place.container === container;
}
