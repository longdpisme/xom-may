import type { Item } from "../items/index.ts";
import { isHeldBy, isIn, type Thing, type Things } from "./things.ts";

const GRAMS_PER_KG = 1000;

export function itemOf(items: readonly Item[], code: string): Item {
	const item = items.find((entry) => entry.code === code);
	if (item === undefined) {
		// Storage refuses a world with an item the files lack.
		throw new Error(`no item ${code}`);
	}
	return item;
}

export function insideOf(things: Things, container: number): Things {
	return things.filter((thing) => isIn(thing, container));
}

export function heldBy(things: Things, person: number): Things {
	return things.filter((thing) => isHeldBy(thing, person));
}

// The thing itself, then what is around it, the outermost last.
export function chainOf(things: Things, thing: Thing): Things {
	const chain = [thing];
	let { place } = thing;
	while (place.kind === "inside") {
		const { container } = place;
		const outer = things.find(({ id }) => id === container);
		if (outer === undefined) {
			break;
		}
		chain.push(outer);
		place = outer.place;
	}
	return chain;
}

// Whole grams, so sums stay exact. With all that is inside.
export function weightOf(
	things: Things,
	items: readonly Item[],
	thing: Thing,
): number {
	const own = Math.round(itemOf(items, thing.item).weight * GRAMS_PER_KG);
	return own + totalWeight(things, items, insideOf(things, thing.id));
}

export function totalWeight(
	things: Things,
	items: readonly Item[],
	chosen: Things,
): number {
	return chosen.reduce(
		(sum, thing) => sum + weightOf(things, items, thing),
		0,
	);
}

// In the hands, with all that is in the bags.
export function carriedWeight(
	things: Things,
	items: readonly Item[],
	person: number,
): number {
	return totalWeight(things, items, heldBy(things, person));
}

export function kilograms(grams: number): number {
	return grams / GRAMS_PER_KG;
}
