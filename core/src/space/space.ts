// Whole millimeters: a saved world loads back exactly.
export const MM_PER_METER = 1000;

export type Point = { readonly x: number; readonly y: number };
// x to the right, y down, from the top left corner of the place.
export type Position = Point & { readonly place: string };

export const PLACE_ROLES = ["start", "respawn"] as const;
export type PlaceRole = (typeof PLACE_ROLES)[number];

export type Place = {
	readonly code: string;
	readonly name: string;
	readonly role: PlaceRole | null;
	// Millimeters.
	readonly width: number;
	readonly height: number;
};

// Every door has one on the other side that leads back.
export type Door = Point & { readonly place: string; readonly to: string };

export const GAIT_CODES = ["walk", "run"] as const;
export type GaitCode = (typeof GAIT_CODES)[number];
export type Gait = {
	readonly code: GaitCode;
	readonly name: string;
	// Meters a second at speed 0 and at speed 99.
	readonly slowest: number;
	readonly fastest: number;
};

export const ACTION_CODES = ["hit", "revive", "enter"] as const;
export type ActionCode = (typeof ACTION_CODES)[number];
export type Action = {
	readonly code: ActionCode;
	readonly name: string;
	// Millimeters.
	readonly range: number;
	// Points used up at once.
	readonly stamina: number;
};

export type Space = {
	readonly places: readonly Place[];
	readonly doors: readonly Door[];
	readonly gaits: Readonly<Record<GaitCode, Gait>>;
	readonly actions: Readonly<Record<ActionCode, Action>>;
};

const MAX_RATING = 99;

export function placeOf(space: Space, code: string): Place | undefined {
	return space.places.find((place) => place.code === code);
}

export function doorBetween(
	space: Space,
	from: string,
	to: string,
): Door | undefined {
	return space.doors.find(
		(door) => door.place === from && door.to === to,
	);
}

// The middle of the place with this role. Loading checked there is one.
export function spawnAt(space: Space, role: PlaceRole): Position {
	const place = space.places.find((entry) => entry.role === role);
	if (place === undefined) {
		throw new Error(`no place with role ${role}`);
	}
	return {
		place: place.code,
		x: Math.round(place.width / 2),
		y: Math.round(place.height / 2),
	};
}

export function distance(a: Point, b: Point): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

export function isInside(point: Point, { width, height }: Place): boolean {
	return (
		point.x >= 0 &&
		point.x <= width &&
		point.y >= 0 &&
		point.y <= height
	);
}

export function clampInto(point: Point, { width, height }: Place): Point {
	return {
		x: Math.min(width, Math.max(0, point.x)),
		y: Math.min(height, Math.max(0, point.y)),
	};
}

// Meters a second. rating: speed, 0 to 99.
export function paceOf({ slowest, fastest }: Gait, rating: number): number {
	return slowest + ((fastest - slowest) * rating) / MAX_RATING;
}

// The straight line toward the goal, never past it.
export function stepToward(from: Point, goal: Point, stride: number): Point {
	const left = distance(from, goal);
	if (left <= stride) {
		return { x: goal.x, y: goal.y };
	}
	const share = stride / left;
	return {
		x: from.x + Math.round((goal.x - from.x) * share),
		y: from.y + Math.round((goal.y - from.y) * share),
	};
}
