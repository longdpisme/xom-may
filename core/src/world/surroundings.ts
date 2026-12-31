import { type Character, speedOf } from "../characters/index.ts";
import {
	type Action,
	distance,
	type GaitCode,
	type Place,
	type Point,
	paceOf,
	placeOf,
	type Space,
} from "../space/index.ts";
import type { Rules } from "./commands.ts";
import type { World } from "./world.ts";

type Near = Point & {
	readonly name: string;
	// Millimeters.
	readonly distance: number;
	// Names of what can be done from here.
	readonly inReach: readonly string[];
};
export type NearPerson = Near & { readonly id: number };
export type NearDoor = Near & { readonly to: string };
export type Pace = {
	readonly code: GaitCode;
	readonly name: string;
	// Meters a second, with the body as it is now.
	readonly pace: number;
};

export type Surroundings = {
	readonly place: Place;
	readonly position: Point;
	readonly goal: Point | null;
	readonly paces: readonly Pace[];
	readonly people: readonly NearPerson[];
	readonly doors: readonly NearDoor[];
};

// null: a place that does not exist, which loading rules out.
export function surroundings(
	world: World,
	character: Character,
	rules: Rules,
): Surroundings | null {
	const { space } = rules;
	const { position, goal } = character;
	const place = placeOf(space, position.place);
	if (place === undefined) {
		return null;
	}
	const speed = speedOf(character, rules);
	const { hit, revive } = space.actions;
	return {
		place,
		position,
		goal,
		paces: Object.values(space.gaits).map((gait) => ({
			code: gait.code,
			name: gait.name,
			pace: paceOf(gait, speed),
		})),
		people: world.characters
			.filter(
				(other) =>
					other.id !== character.id &&
					other.position.place === place.code,
			)
			.map((other) => ({
				id: other.id,
				name: other.name,
				...near(position, other.position, [
					hit,
					revive,
				]),
			})),
		doors: nearDoors(position, place, space),
	};
}

function nearDoors(
	from: Point,
	place: Place,
	space: Space,
): readonly NearDoor[] {
	return space.doors
		.filter((door) => door.place === place.code)
		.map((door) => ({
			to: door.to,
			name: placeOf(space, door.to)?.name ?? door.to,
			...near(from, door, [space.actions.enter]),
		}));
}

function near(from: Point, { x, y }: Point, actions: readonly Action[]) {
	const away = distance(from, { x, y });
	return {
		x,
		y,
		distance: away,
		inReach: actions
			.filter(({ range }) => away <= range)
			.map(({ name }) => name),
	};
}
