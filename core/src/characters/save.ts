import {
	ACTIVITIES,
	type Activity,
	ALIVE,
	CAUSES,
	type Life,
	type Stats,
} from "../health/index.ts";
import {
	type Fields,
	isCount,
	isIntegerBetween,
	isOneOf,
	isRecord,
} from "../shared/index.ts";
import {
	clampInto,
	type Point,
	placeOf,
	type Space,
	spawnAt,
} from "../space/index.ts";
import { type Character, MAX_HEIGHT, MIN_HEIGHT } from "./character.ts";
import { parseName } from "./names.ts";
import { decodeBody } from "./save-body.ts";

// time: now, in the world the character comes from.
export function decodeCharacter(
	data: unknown,
	time: number,
	stats: Stats,
	space: Space,
): Character | null {
	if (
		!isRecord(data) ||
		!isIntegerBetween(data.id, 1, Number.MAX_SAFE_INTEGER)
	) {
		return null;
	}
	const { id, name, height, activity } = data;
	const parsedName = typeof name === "string" ? parseName(name) : null;
	const life = decodeLife(data.life, time);
	const body = decodeBody(data.body, stats);
	const spot = decodeSpot(data, space);
	if (
		parsedName?.kind !== "ok" ||
		!isIntegerBetween(height, MIN_HEIGHT, MAX_HEIGHT) ||
		!isOneOf(ACTIVITIES, activity) ||
		life === null ||
		body === null ||
		spot === null ||
		!agree(activity, life, body.rhythm.asleepAt, spot.goal)
	) {
		return null;
	}
	return {
		id,
		name: parsedName.name,
		height,
		...spot,
		activity,
		life,
		body,
	};
}

// Asleep without a start is fine: saves of the first version lack it.
function agree(
	activity: Activity,
	life: Life,
	asleepAt: number | null,
	goal: Point | null,
): boolean {
	return (
		(life.kind === "alive" || activity === "stand") &&
		(asleepAt === null || activity === "sleep") &&
		(goal === null || activity === "walk" || activity === "run")
	);
}

type Spot = Pick<Character, "position" | "goal">;

// The files may have changed since: a place that is gone moves the
// character to the start, a smaller one pushes it inside.
function decodeSpot(data: Fields, space: Space): Spot | null {
	const { position } = data;
	const goal = data.goal === null ? null : decodePoint(data.goal);
	const point = decodePoint(position);
	if (
		point === null ||
		(goal === null && data.goal !== null) ||
		!isRecord(position) ||
		typeof position.place !== "string"
	) {
		return null;
	}
	const place = placeOf(space, position.place);
	return place === undefined
		? { position: spawnAt(space, "start"), goal: null }
		: {
				position: {
					place: place.code,
					...clampInto(point, place),
				},
				goal: goal && clampInto(goal, place),
			};
}

function decodePoint(data: unknown): Point | null {
	return isRecord(data) && isCount(data.x) && isCount(data.y)
		? { x: data.x, y: data.y }
		: null;
}

function decodeLife(data: unknown, time: number): Life | null {
	if (!isRecord(data)) {
		return null;
	}
	const { kind, since, cause } = data;
	if (kind === "alive") {
		return (since ?? cause ?? null) === null ? ALIVE : null;
	}
	const isValid =
		kind === "dead" &&
		isIntegerBetween(since, 0, time) &&
		isOneOf(CAUSES, cause);
	return isValid ? { kind, since, cause } : null;
}
