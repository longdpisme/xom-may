import { distance, type Point } from "../space/index.ts";
import type { Thing, ThingRef, Things } from "./things.ts";
import { chainOf } from "./tree.ts";

export type Reacher = { readonly id: number; readonly position: Point };

// Where a thing is, seen from one person.
type Spotted = {
	readonly thing: Thing;
	readonly where: "hand" | "bag" | "ground" | "person";
	// Millimeters. 0 for what the person carries.
	readonly away: number;
};

// Hands first, then bags, then the ground, the nearest first.
export function withinReach(
	things: Things,
	person: Reacher,
	range: number,
): Things {
	const order = ["hand", "bag", "ground"];
	return things
		.map((thing) => spot(things, person, thing))
		.filter(
			({ where, away }) =>
				where !== "person" && away <= range,
		)
		.sort(
			(a, b) =>
				order.indexOf(a.where) -
					order.indexOf(b.where) ||
				a.away - b.away,
		)
		.map(({ thing }) => thing);
}

// In the hands of a person, or in a bag there.
export function carriedBy(things: Things, person: number): Things {
	return things.filter((thing) => isCarriedBy(things, person, thing));
}

export function isCarriedBy(
	things: Things,
	person: number,
	thing: Thing,
): boolean {
	const place = chainOf(things, thing).at(-1)?.place;
	return place?.kind === "held" && place.by === person;
}

export function matches(thing: Thing, { code, id }: ThingRef): boolean {
	return thing.item === code && (id === null || thing.id === id);
}

function spot(things: Things, person: Reacher, thing: Thing): Spotted {
	const place = chainOf(things, thing).at(-1)?.place;
	if (place?.kind === "ground") {
		const away = distance(person.position, place.at);
		return { thing, where: "ground", away };
	}
	if (place?.kind !== "held" || place.by !== person.id) {
		return { thing, where: "person", away: 0 };
	}
	const where = thing.place.kind === "held" ? "hand" : "bag";
	return { thing, where, away: 0 };
}
