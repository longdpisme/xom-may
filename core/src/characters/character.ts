import {
	type Activity,
	ALIVE,
	type Body,
	type Life,
	newBody,
	STANDARD_HEIGHT,
	type Stats,
} from "../health/index.ts";
import type { Point, Position } from "../space/index.ts";

export const MIN_HEIGHT = 140;
export const MAX_HEIGHT = 200;
export const DEFAULT_HEIGHT = STANDARD_HEIGHT;

export type Character = {
	// 1, 2, 3... in the order of creation. Never changes.
	readonly id: number;
	readonly name: string;
	// Centimeters. Never changes.
	readonly height: number;
	readonly position: Position;
	// Where the walk or run goes. null: nowhere.
	readonly goal: Point | null;
	readonly activity: Activity;
	readonly life: Life;
	readonly body: Body;
};

export function newCharacter(
	id: number,
	name: string,
	height: number,
	stats: Stats,
	position: Position,
): Character {
	return {
		id,
		name,
		height,
		position,
		goal: null,
		activity: "stand",
		life: ALIVE,
		body: newBody(stats),
	};
}
