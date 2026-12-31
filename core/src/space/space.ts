// Whole millimeters: a saved world loads back exactly.
export const MM_PER_METER = 1000;
// Meters from 0, 0 to each side. Keeps every sum a whole number.
export const MAX_COORDINATE = 10_000;

// The world is one flat plane: x to the right, y down.
export type Point = { readonly x: number; readonly y: number };

// Where everybody starts, and comes back after death.
export const ORIGIN: Point = { x: 0, y: 0 };

const LIMIT = MAX_COORDINATE * MM_PER_METER;

export function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

// Also refuses NaN.
export function isOnPlane({ x, y }: Point): boolean {
	return Math.abs(x) <= LIMIT && Math.abs(y) <= LIMIT;
}

// Straight away from someone. On the same spot: to the right.
export function stepAway(from: Point, other: Point, stride: number): Point {
	const apart = distance(from, other);
	const [dx, dy] =
		apart === 0
			? [1, 0]
			: [
					(from.x - other.x) / apart,
					(from.y - other.y) / apart,
				];
	return {
		x: clamp(from.x + Math.round(dx * stride)),
		y: clamp(from.y + Math.round(dy * stride)),
	};
}

function clamp(value: number): number {
	return Math.min(LIMIT, Math.max(-LIMIT, value));
}
