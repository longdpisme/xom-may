import {
	type Activity,
	ALIVE,
	type Body,
	type Life,
	newBody,
	type Stats,
} from "../health/index.ts";

export type Character = {
	// 1, 2, 3... in the order of creation. Never changes.
	readonly id: number;
	readonly name: string;
	readonly activity: Activity;
	readonly life: Life;
	readonly body: Body;
};

export function newCharacter(
	id: number,
	name: string,
	stats: Stats,
): Character {
	return {
		id,
		name,
		activity: "stand",
		life: ALIVE,
		body: newBody(stats),
	};
}
