import { type Character, speedOf } from "../characters/index.ts";
import { distance, type Gait, type Point, paceOf } from "../space/index.ts";
import type { Rules } from "./commands.ts";
import type { World } from "./world.ts";

export type NearPerson = {
	readonly id: number;
	readonly name: string;
	readonly position: Point;
	// Millimeters.
	readonly distance: number;
	// Names of the interactions that reach this far.
	readonly inReach: readonly string[];
};

export type Surroundings = {
	readonly position: Point;
	readonly goal: Point | null;
	// Meters a second, with the body as it is now.
	readonly paces: Readonly<Record<Gait, number>>;
	readonly people: readonly NearPerson[];
};

export function surroundings(
	world: World,
	character: Character,
	rules: Rules,
): Surroundings {
	const { id, position, goal } = character;
	const speed = speedOf(character, rules);
	return {
		position,
		goal,
		paces: {
			walk: paceOf("walk", speed),
			run: paceOf("run", speed),
		},
		people: world.characters
			.filter((other) => other.id !== id)
			.map((other) => nearPerson(position, other, rules)),
	};
}

function nearPerson(
	from: Point,
	{ id, name, position }: Character,
	{ interactions }: Rules,
): NearPerson {
	const away = distance(from, position);
	return {
		id,
		name,
		position,
		distance: away,
		inReach: Object.values(interactions)
			.filter(({ range }) => away <= range)
			.map((rule) => rule.name),
	};
}
