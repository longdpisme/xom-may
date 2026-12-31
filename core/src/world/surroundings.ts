import type { Character } from "../characters/index.ts";
import type { InteractionRule } from "../interactions/index.ts";
import { distance, type Point } from "../space/index.ts";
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
	interactions: readonly InteractionRule[],
): readonly NearPerson[] {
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
