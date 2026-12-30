export const PARTS_PER_POINT = 14400;
export const UNITS_PER_SECOND = 20;
export const MAX_POINTS = 100;
export const FULL = MAX_POINTS * PARTS_PER_POINT;
export const UNITS_PER_MINUTE = 60 * UNITS_PER_SECOND;

export const STATS = ["food", "water", "energy", "stamina"] as const;
export type Stat = (typeof STATS)[number];

export const ACTIVITIES = ["stand", "walk", "run", "sleep"] as const;
export type Activity = (typeof ACTIVITIES)[number];

export type Digesting = {
	readonly item: string;
	readonly food: number;
	readonly water: number;
	readonly duration: number;
	readonly elapsed: number;
};

export type Body = { readonly [S in Stat]: number } & {
	readonly digesting: readonly Digesting[];
};

export type Nutrition = {
	readonly code: string;
	readonly food: number;
	readonly water: number;
	readonly minutes: number;
};

const START_POINTS = 80;

export function newBody(): Body {
	const start = START_POINTS * PARTS_PER_POINT;
	return {
		food: start,
		water: start,
		energy: start,
		stamina: FULL,
		digesting: [],
	};
}

export function toWholePoints(parts: number): number {
	return Math.ceil(parts / PARTS_PER_POINT);
}

export function isTired(body: Body): boolean {
	return body.food === 0 || body.water === 0 || body.energy === 0;
}
