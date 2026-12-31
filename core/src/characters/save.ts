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
	isIntegerBetween,
	isOneOf,
	isRecord,
} from "../shared/index.ts";
import { isOnPlane, type Point } from "../space/index.ts";
import { type Character, MAX_HEIGHT, MIN_HEIGHT } from "./character.ts";
import { parseName } from "./names.ts";
import { decodeBody } from "./save-body.ts";

// time: now, in the world the character comes from.
export function decodeCharacter(
	data: unknown,
	time: number,
	stats: Stats,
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
	const spot = decodeSpot(data);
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

function decodeSpot(data: Fields): Spot | null {
	const goal = data.goal === null ? null : decodePoint(data.goal);
	const position = decodePoint(data.position);
	return position === null || (goal === null && data.goal !== null)
		? null
		: { position, goal };
}

function decodePoint(data: unknown): Point | null {
	return isRecord(data) &&
		isWhole(data.x) &&
		isWhole(data.y) &&
		isOnPlane({ x: data.x, y: data.y })
		? { x: data.x, y: data.y }
		: null;
}

function isWhole(value: unknown): value is number {
	return Number.isSafeInteger(value);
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
