import {
	BODY_PARTS,
	type BodyPart,
	type CharacterCommand,
	type Interaction,
	STAT_CODES,
	type StatCode,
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
	where: ({ char }) => (isCharRef(char) ? { kind: "where", char } : null),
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
	go: ({ x, y }) =>
		isNumber(x) && isNumber(y) ? { kind: "go", x, y } : null,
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

const INTERACTION_PARSERS: Readonly<
	Record<Interaction["kind"], (fields: Fields) => Interaction | null>
> = {
	use: ({ item, target }) =>
		isString(item) && (target === null || isNumber(target))
			? { kind: "use", item, target }
			: null,
	touch: ({ target }) =>
		isNumber(target) ? { kind: "touch", target } : null,
	push: ({ target }) =>
		isNumber(target) ? { kind: "push", target } : null,
	hit: ({ target, part }) =>
		isNumber(target) && isBodyPart(part)
			? { kind: "hit", target, part }
			: null,
	revive: ({ target }) =>
		isNumber(target) ? { kind: "revive", target } : null,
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
	return isFields(data) && isKeyOf(INTERACTION_PARSERS, data.kind)
		? INTERACTION_PARSERS[data.kind](data)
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

function isBodyPart(value: unknown): value is BodyPart {
	return BODY_PARTS.some((part) => part === value);
}

function isStat(value: unknown): value is StatCode {
	return STAT_CODES.some((stat) => stat === value);
}
