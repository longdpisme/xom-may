import {
	BODY_PARTS,
	type BodyPart,
	type Cell,
	type CharacterCommand,
	type Interaction,
	isTurn,
	STAT_CODES,
	type StatCode,
	type ThingRef,
} from "@city/core";
import type { CharRef, Request } from "@city/protocol";

type Fields = Readonly<Record<string, unknown>>;
type Parser = (fields: Fields) => Request | null;

const PARSERS: Readonly<Record<Request["kind"], Parser>> = {
	time: () => ({ kind: "time" }),
	items: () => ({ kind: "items" }),
	stats: () => ({ kind: "stats" }),
	characters: () => ({ kind: "characters" }),
	bodies: ({ chars }) =>
		isListOf(chars, isCharRef) ? { kind: "bodies", chars } : null,
	"recent-events": ({ chars }) =>
		isListOf(chars, isNumber)
			? { kind: "recent-events", chars }
			: null,
	"events-after": ({ after, chars }) =>
		isListOf(chars, isNumber) && (after === null || isNumber(after))
			? { kind: "events-after", after, chars }
			: null,
	create: ({ name, height }) =>
		isString(name) && isNumber(height)
			? { kind: "create", name, height }
			: null,
	act: ({ char, command }) => {
		const parsed = parseCharacterCommand(command);
		return isCharRef(char) && parsed !== null
			? { kind: "act", char, command: parsed }
			: null;
	},
	interact: ({ char, interaction }) => {
		const parsed = parseInteraction(interaction);
		return isCharRef(char) && parsed !== null
			? { kind: "interact", char, interaction: parsed }
			: null;
	},
	things: ({ char }) =>
		isCharRef(char) ? { kind: "things", char } : null,
	"create-item": ({ char, item }) =>
		isCharRef(char) && isString(item)
			? { kind: "create-item", char, item }
			: null,
	position: ({ char }) =>
		isCharRef(char) ? { kind: "position", char } : null,
	speed: ({ speed }) =>
		isNumber(speed) ? { kind: "speed", speed } : null,
	pause: () => ({ kind: "pause" }),
	resume: () => ({ kind: "resume" }),
	wait: ({ seconds }) =>
		isNumber(seconds) ? { kind: "wait", seconds } : null,
};

const COMMAND_PARSERS: Readonly<
	Record<
		CharacterCommand["kind"],
		(fields: Fields) => CharacterCommand | null
	>
> = {
	move: ({ to }) =>
		to === "stand" ||
		to === "walk" ||
		to === "run" ||
		to === "train"
			? { kind: "move", to }
			: null,
	sleep: () => ({ kind: "sleep" }),
	wake: () => ({ kind: "wake" }),
	bandage: ({ injury }) =>
		isNumber(injury) ? { kind: "bandage", injury } : null,
	revive: () => ({ kind: "revive" }),
	place: ({ x, y }) =>
		isNumber(x) && isNumber(y) ? { kind: "place", x, y } : null,
	injure: ({ part, bleed }) =>
		isBodyPart(part) && isNumber(bleed)
			? { kind: "injure", part, bleed }
			: null,
	set: ({ stat, points }) =>
		isStat(stat) && isNumber(points)
			? { kind: "set", stat, points }
			: null,
	reset: () => ({ kind: "reset" }),
};

export function parseRequest(text: string): Request | null {
	const data = parseJson(text);
	return isFields(data) && isKeyOf(PARSERS, data.kind)
		? PARSERS[data.kind](data)
		: null;
}

function parseCharacterCommand(data: unknown): CharacterCommand | null {
	return isFields(data) && isKeyOf(COMMAND_PARSERS, data.kind)
		? COMMAND_PARSERS[data.kind](data)
		: null;
}

function parseInteraction(data: unknown): Interaction | null {
	if (!isFields(data)) {
		return null;
	}
	const { code, target, item, part, into, at, turn } = data;
	return isString(code) &&
		(target === null || isNumber(target)) &&
		(item === null || isThingRef(item)) &&
		(part === null || isBodyPart(part)) &&
		(into === null || isThingRef(into)) &&
		(at === null || isCell(at)) &&
		(turn === null || isTurn(turn))
		? { code, target, item, part, into, at, turn }
		: null;
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

// Own keys only: "toString" must not reach a parser.
function isKeyOf<K extends string>(
	table: Readonly<Record<K, unknown>>,
	key: unknown,
): key is K {
	return isString(key) && Object.hasOwn(table, key);
}

function isFields(value: unknown): value is Fields {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value)
	);
}

function isListOf<T>(
	value: unknown,
	check: (entry: unknown) => entry is T,
): value is readonly T[] {
	return Array.isArray(value) && value.every(check);
}

function isString(value: unknown): value is string {
	return typeof value === "string";
}

function isNumber(value: unknown): value is number {
	return typeof value === "number";
}

function isCharRef(value: unknown): value is CharRef {
	return value === null || isNumber(value);
}

function isThingRef(value: unknown): value is ThingRef {
	return (
		isFields(value) &&
		isString(value.code) &&
		(value.id === null || isNumber(value.id))
	);
}

function isCell(value: unknown): value is Cell {
	return (
		isFields(value) &&
		Number.isSafeInteger(value.x) &&
		Number.isSafeInteger(value.y)
	);
}

function isBodyPart(value: unknown): value is BodyPart {
	return BODY_PARTS.some((part) => part === value);
}

function isStat(value: unknown): value is StatCode {
	return STAT_CODES.some((stat) => stat === value);
}
