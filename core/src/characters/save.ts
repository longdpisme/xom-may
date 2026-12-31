import {
	ACTIVITIES,
	type Activity,
	ALIVE,
	CAUSES,
	type Life,
	type Stats,
} from "../health/index.ts";
import { isIntegerBetween, isOneOf, isRecord } from "../shared/index.ts";
import type { Character } from "./character.ts";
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
	const { id, name, activity } = data;
	const parsedName = typeof name === "string" ? parseName(name) : null;
	const life = decodeLife(data.life, time);
	const body = decodeBody(data.body, stats);
	if (
		parsedName?.kind !== "ok" ||
		!isOneOf(ACTIVITIES, activity) ||
		life === null ||
		body === null ||
		!agree(activity, life, body.rhythm.asleepAt)
	) {
		return null;
	}
	return { id, name: parsedName.name, activity, life, body };
}

// Asleep without a start is fine: saves of the first version lack it.
function agree(
	activity: Activity,
	life: Life,
	asleepAt: number | null,
): boolean {
	return (
		(life.kind === "alive" || activity === "stand") &&
		(asleepAt === null || activity === "sleep")
	);
}

function decodeLife(data: unknown, time: number): Life | null {
	if (!isRecord(data)) {
		return null;
	}
	const { kind, since, cause, reviving } = data;
	if (kind === "alive") {
		const isPlain = (since ?? cause ?? null) === null && !reviving;
		return isPlain ? ALIVE : null;
	}
	if (!isIntegerBetween(since, 0, time) || !isOneOf(CAUSES, cause)) {
		return null;
	}
	if (kind === "dead") {
		return reviving ? null : { kind, since, cause };
	}
	return kind === "unconscious" && typeof reviving === "boolean"
		? { kind, since, cause, reviving }
		: null;
}
