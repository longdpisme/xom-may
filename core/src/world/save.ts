import { type Character, parseName } from "../characters/index.ts";
import {
	ACTIVITIES,
	type Activity,
	type Body,
	type Digesting,
	FULL,
} from "../health/index.ts";
import { isIntegerBetween } from "../shared/index.ts";
import { MAX_CHARACTERS } from "./commands.ts";
import type { World } from "./world.ts";

const VERSION = 1;
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type DecodeResult =
	{ kind: "ok"; world: World } | { kind: "error"; where: string };

export function encode(world: World): string {
	return JSON.stringify({ version: VERSION, ...world });
}

export function decode(text: string): DecodeResult {
	const data = parseJson(text);
	if (!isRecord(data)) {
		return { kind: "error", where: "json" };
	}
	if (data.version !== VERSION) {
		return { kind: "error", where: "version" };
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
		const character = decodeCharacter(entry);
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

function decodeCharacter(data: unknown): Character | null {
	if (
		!isRecord(data) ||
		typeof data.id !== "string" ||
		!ID_PATTERN.test(data.id)
	) {
		return null;
	}
	const { id, name, activity } = data;
	const parsedName = typeof name === "string" ? parseName(name) : null;
	const body = decodeBody(data.body);
	if (
		parsedName?.kind !== "ok" ||
		!isActivity(activity) ||
		body === null
	) {
		return null;
	}
	return { id, name: parsedName.name, activity, body };
}

function decodeBody(data: unknown): Body | null {
	if (!isRecord(data) || !Array.isArray(data.digesting)) {
		return null;
	}
	const { food, water, energy, stamina } = data;
	const digesting = data.digesting
		.map(decodeDigesting)
		.filter((meal) => meal !== null);
	const valid =
		isParts(food) &&
		isParts(water) &&
		isParts(energy) &&
		isParts(stamina) &&
		digesting.length === data.digesting.length;
	return valid ? { food, water, energy, stamina, digesting } : null;
}

function decodeDigesting(data: unknown): Digesting | null {
	if (!isRecord(data)) {
		return null;
	}
	const { item, food, water, duration, elapsed } = data;
	const valid =
		typeof item === "string" &&
		isParts(food) &&
		isParts(water) &&
		isCount(duration) &&
		isCount(elapsed) &&
		elapsed < duration;
	return valid ? { item, food, water, duration, elapsed } : null;
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value)
	);
}

function isActivity(value: unknown): value is Activity {
	return ACTIVITIES.some((activity) => activity === value);
}

function isParts(value: unknown): value is number {
	return isIntegerBetween(value, 0, FULL);
}

function isCount(value: unknown): value is number {
	return isIntegerBetween(value, 0, Number.MAX_SAFE_INTEGER);
}
