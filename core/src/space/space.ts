// Whole millimeters: a saved world loads back exactly.
export const MM_PER_METER = 1000;
// Meters from 0, 0 to each side. Keeps every sum a whole number.
export const MAX_COORDINATE = 10_000;

// The world is one flat plane: x to the right, y down.
export type Point = { readonly x: number; readonly y: number };

// Where everybody starts, and comes back after death.
export const ORIGIN: Point = { x: 0, y: 0 };

export type Gait = "walk" | "run";

// Meters a second, at speed 0 and at speed 99.
const PACES: Readonly<
	Record<Gait, { readonly slowest: number; readonly fastest: number }>
> = {
	walk: { slowest: 0.7, fastest: 1.85 },
	run: { slowest: 2.5, fastest: 6.6 },
};
const MAX_RATING = 99;
const LIMIT = MAX_COORDINATE * MM_PER_METER;

export function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

// Also refuses NaN.
export function isOnPlane({ x, y }: Point): boolean {
	return Math.abs(x) <= LIMIT && Math.abs(y) <= LIMIT;
}

// Meters a second. rating: speed, 0 to 99.
export function paceOf(gait: Gait, rating: number): number {
	const { slowest, fastest } = PACES[gait];
	return slowest + ((fastest - slowest) * rating) / MAX_RATING;
}

// The straight line toward the goal, never past it.
export function stepToward(from: Point, goal: Point, stride: number): Point {
	const left = distance(from, goal);
	return left <= stride ? goal : along(from, goal, stride / left);
}

// Straight away from someone. On the same spot: to the right.
export function stepAway(from: Point, other: Point, stride: number): Point {
	const apart = distance(from, other);
	const next =
		apart === 0
			? { x: from.x + stride, y: from.y }
			: along(from, other, -stride / apart);
	return { x: clamp(next.x), y: clamp(next.y) };
}

function along(from: Point, to: Point, share: number): Point {
	return {
		x: from.x + Math.round((to.x - from.x) * share),
		y: from.y + Math.round((to.y - from.y) * share),
	};
}

function clamp(value: number): number {
	return Math.min(LIMIT, Math.max(-LIMIT, value));
}
