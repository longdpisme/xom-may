import {
	type Activity,
	ALIVE,
	type Body,
	type Life,
	newBody,
	type Stats,
} from "../health/index.ts";

export const MIN_HEIGHT = 140;
export const MAX_HEIGHT = 200;
export const DEFAULT_HEIGHT = 165;

export type Character = {
	// 1, 2, 3... in the order of creation. Never changes.
	readonly id: number;
	readonly name: string;
	// Centimeters. Never changes.
	readonly height: number;
	readonly activity: Activity;
	readonly life: Life;
	readonly body: Body;
};

export function newCharacter(
	id: number,
	name: string,
	height: number,
	stats: Stats,
): Character {
	return {
		id,
		name,
		height,
		activity: "stand",
		life: ALIVE,
		body: newBody(stats),
	};
}
