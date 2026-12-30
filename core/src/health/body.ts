import type { Injury } from "./injuries.ts";
import { newRhythm, type Rhythm } from "./rhythm.ts";

// Large enough that 0.5% of the slowest rate is still a whole number.
export const PARTS_PER_POINT = 14_400_000;
export const UNITS_PER_SECOND = 20;
export const MAX_POINTS = 100;
export const FULL = MAX_POINTS * PARTS_PER_POINT;
export const UNITS_PER_MINUTE = 60 * UNITS_PER_SECOND;

export const STATS = [
	"food",
	"water",
	"energy",
	"stamina",
	"fat",
	"muscle",
	"blood",
] as const;
export type Stat = (typeof STATS)[number];
export type Stats = { readonly [S in Stat]: number };

export const ACTIVITIES = ["stand", "walk", "run", "sleep", "train"] as const;
export type Activity = (typeof ACTIVITIES)[number];

export type Digesting = {
	readonly item: string;
	readonly food: number;
	readonly water: number;
	readonly duration: number;
	readonly elapsed: number;
};

export type Body = Stats & {
	readonly digesting: readonly Digesting[];
	readonly injuries: readonly Injury[];
	// How long water has been at 0 without a break.
	readonly dry: number;
	readonly rhythm: Rhythm;
};

export type Nutrition = {
	readonly code: string;
	readonly food: number;
	readonly water: number;
	readonly minutes: number;
};

// Normal fat and muscle: all rates are 100% here.
export const NORMAL_POINTS = 30;
const START_POINTS = 80;
const RESPAWN_POINTS = 50;

export function newBody(): Body {
	const start = START_POINTS * PARTS_PER_POINT;
	const normal = NORMAL_POINTS * PARTS_PER_POINT;
	return {
		food: start,
		water: start,
		energy: start,
		stamina: FULL,
		fat: normal,
		muscle: normal,
		blood: FULL,
		digesting: [],
		injuries: [],
		dry: 0,
		rhythm: newRhythm(),
	};
}

// Out of the hospital: healed and fed, the shape stays.
export function respawnBody({ fat, muscle, rhythm }: Body): Body {
	const start = RESPAWN_POINTS * PARTS_PER_POINT;
	return {
		...newBody(),
		food: start,
		water: start,
		energy: start,
		fat,
		muscle,
		rhythm,
	};
}

export function toWholePoints(parts: number): number {
	return Math.ceil(parts / PARTS_PER_POINT);
}
