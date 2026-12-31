import type { Injury } from "./injuries.ts";
import { newRhythm, type Rhythm } from "./rhythm.ts";
import {
	type Effect,
	mapStats,
	type StatCode,
	type Stats,
	type StatValues,
} from "./stats.ts";

// Large enough that 0.5% of the slowest rate is still a whole number.
export const PARTS_PER_POINT = 14_400_000;
export const UNITS_PER_SECOND = 20;
export const UNITS_PER_MINUTE = 60 * UNITS_PER_SECOND;

export type Meal = {
	readonly item: string;
	readonly effects: readonly Effect[];
	readonly duration: number;
	readonly elapsed: number;
};

export type Body = StatValues & {
	// Still digesting.
	readonly meals: readonly Meal[];
	readonly injuries: readonly Injury[];
	// Someone is giving first aid.
	readonly reviving: boolean;
	// How long hydration has been empty without a break.
	readonly dry: number;
	// How long the heart has been too fast without a break.
	readonly racing: number;
	readonly rhythm: Rhythm;
};

export type Nutrition = {
	readonly effects: readonly Effect[];
	readonly code: string;
	readonly digestTime: number;
};

export function newBody(stats: Stats): Body {
	return {
		...mapStats((code) => toParts(stats[code].start)),
		meals: [],
		injuries: [],
		reviving: false,
		dry: 0,
		racing: 0,
		rhythm: newRhythm(),
	};
}

// Out of the hospital: healed and fed, the shape stays.
export function respawnBody(body: Body, stats: Stats): Body {
	const values = mapStats((code) => {
		const { respawn } = stats[code];
		return respawn === null ? body[code] : toParts(respawn);
	});
	return fitBody(
		{ ...newBody(stats), ...values, rhythm: body.rhythm },
		stats,
	);
}

// After the numbers of a stat changed: old values go to the nearest
// one allowed, a stat turned off goes to its start.
export function fitBody(body: Body, stats: Stats): Body {
	return {
		...body,
		...mapStats((code) =>
			stats[code].enabled
				? clampParts(body[code], stats[code])
				: toParts(stats[code].start),
		),
	};
}

export function clampParts(
	value: number,
	{ min, max }: { readonly min: number; readonly max: number },
): number {
	return Math.min(toParts(max), Math.max(toParts(min), value));
}

export function isEmpty(body: Body, stats: Stats, code: StatCode): boolean {
	return body[code] <= toParts(stats[code].min);
}

export function toParts(points: number): number {
	// Rounded: a point may have decimals, like 0.3 kg.
	return Math.round(points * PARTS_PER_POINT);
}

// The number on screen.
export function shownPoints(body: Body, stats: Stats, code: StatCode): number {
	const scale = 10 ** stats[code].decimals;
	return Math.ceil((body[code] * scale) / PARTS_PER_POINT) / scale;
}

export function toWholePoints(parts: number): number {
	return Math.ceil(parts / PARTS_PER_POINT);
}
