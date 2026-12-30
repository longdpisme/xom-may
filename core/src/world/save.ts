import { type Character, parseName } from "../characters/index.ts";
import {
	ACTIVITIES,
	type Activity,
	ALIVE,
	CAUSES,
	type Life,
} from "../health/index.ts";
import { isIntegerBetween } from "../shared/index.ts";
import { MAX_CHARACTERS } from "./commands.ts";
import { decodeBody, isCount, isOneOf, isRecord } from "./save-body.ts";
import type { World } from "./world.ts";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type DecodeResult =
	{ kind: "ok"; world: World } | { kind: "error"; where: string };

// Plain data in, from wherever the server keeps it.
export function decode(data: unknown): DecodeResult {
	if (!isRecord(data)) {
		return { kind: "error", where: "world" };
	}
	const { time, characters } = data;
	if (!isCount(time)) {
		return { kind: "error", where: "time" };
	}
	if (!Array.isArray(characters) || characters.length > MAX_CHARACTERS) {
		return { kind: "error", where: "characters" };
	}
	const decoded: Character[] = [];
	for (const [index, entry] of characters.entries()) {
		const character = decodeCharacter(entry, time);
		if (
			character === null ||
			decoded.some((other) => other.id === character.id)
		) {
			return { kind: "error", where: `characters[${index}]` };
		}
		decoded.push(character);
	}
	return { kind: "ok", world: { time, characters: decoded } };
}

function decodeCharacter(data: unknown, time: number): Character | null {
	if (
		!isRecord(data) ||
		typeof data.id !== "string" ||
		!ID_PATTERN.test(data.id)
	) {
		return null;
	}
	const { id, name, activity } = data;
	const parsedName = typeof name === "string" ? parseName(name) : null;
	const life = decodeLife(data.life, time);
	const body = decodeBody(data.body);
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
	const { kind, since, cause, aided } = data;
	if (kind === "alive") {
		const isPlain = (since ?? cause ?? null) === null && !aided;
		return isPlain ? ALIVE : null;
	}
	if (!isIntegerBetween(since, 0, time) || !isOneOf(CAUSES, cause)) {
		return null;
	}
	if (kind === "dead") {
		return aided ? null : { kind, since, cause };
	}
	return kind === "unconscious" && typeof aided === "boolean"
		? { kind, since, cause, aided }
		: null;
}
