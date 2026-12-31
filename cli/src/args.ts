import {
	BODY_PARTS,
	type CharacterCommand,
	DEFAULT_HEIGHT,
	isOneOf,
	STAT_CODES,
	type ThingRef,
} from "@city/core";
import type { Action, ParseError, Topic } from "./action.ts";
import {
	fail,
	findMisusedOption,
	INTEGER_PATTERN,
	type Options,
	splitOptions,
} from "./options.ts";
import { parseRef } from "./refs.ts";

export type ParseResult =
	{ kind: "ok"; action: Action } | { kind: "error"; error: ParseError };

const SECONDS_PER_UNIT: Readonly<Record<string, number>> = {
	s: 1,
	m: 60,
	h: 3600,
};
const DURATION_PATTERN = /^(\d+)([smh])$/;
const LENGTH_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;
export function parseArgs(args: readonly string[]): ParseResult {
	if (
		args.length === 0 ||
		args.includes("--help") ||
		args[0] === "help"
	) {
		return ok({ kind: "help", group: null });
	}
	const split = splitOptions(args);
	if (split.kind === "error") {
		return split;
	}
	const { words, options } = split;
	const { chars } = options;
	const [group = "", verb, ...rest] = words;
	const misused = findMisusedOption(group, verb, options);
	if (misused !== null) {
		return fail({ kind: "option-not-allowed", option: misused });
	}
	switch (group) {
		case "time":
			return parseTopic(
				{ kind: "time" },
				words.slice(1),
				options,
			);
		case "event":
			return parseTopic(
				{ kind: "event", chars },
				words.slice(1),
				options,
			);
		case "body":
			return verb === "set"
				? parseSet(rest, options)
				: parseTopic(
						{ kind: "body", chars },
						words.slice(1),
						options,
					);
		case "char":
			return parseChar(verb, rest, options);
		case "item":
			return verb === "create"
				? withWord(rest, "item", (item) =>
						forOne(options, (char) => ({
							kind: "create-item",
							char,
							item,
						})),
					)
				: parseCatalog(
						"item",
						"list-items",
						verb,
						rest,
					);
		case "stat":
			return parseCatalog("stat", "list-stats", verb, rest);
		case "world":
			return parseWorld(verb, rest);
		default:
			return unknown(words);
	}
}

function parseTopic(
	topic: Topic,
	extra: readonly string[],
	options: Options,
): ParseResult {
	if (extra.length > 0) {
		return unknown([topic.kind, ...extra]);
	}
	const { watch, log, compact } = options;
	if (!watch && (log || compact)) {
		const option = log ? "--log" : "--compact";
		return fail({ kind: "option-without-watch", option });
	}
	if (!watch) {
		return ok({ kind: "show", topic });
	}
	if (log && compact) {
		return fail({ kind: "log-with-compact" });
	}
	if (log || topic.kind === "event") {
		return ok({ kind: "watch", topic, style: "lines" });
	}
	const style = compact ? "compact" : "screen";
	return ok({ kind: "watch", topic, style });
}

function parseChar(
	verb: string | undefined,
	rest: readonly string[],
	options: Options,
): ParseResult {
	switch (verb) {
		case undefined:
			return ok({ kind: "help", group: "char" });
		case "create":
			return rest.length === 0
				? fail({ kind: "missing", what: "name" })
				: ok({
						kind: "create",
						name: rest.join(" "),
						height:
							options.height ??
							DEFAULT_HEIGHT,
					});
		case "list":
			return exactly(rest, 0, () =>
				ok({ kind: "list-characters" }),
			);
		case "switch":
			return withWord(rest, "id", (text) =>
				withInteger(text, (id) =>
					ok({ kind: "switch", id }),
				),
			);
		case "use":
		case "eat":
		case "drink":
			return withWord(rest, "item", (text) =>
				withRef(text, (item) =>
					interact(options, "use", null, item),
				),
			);
		case "stand":
		case "walk":
		case "run":
		case "train":
			return exactly(rest, 0, () =>
				act(options, { kind: "move", to: verb }),
			);
		case "items":
			return exactly(rest, 0, () =>
				forOne(options, (char) => ({
					kind: "things",
					char,
				})),
			);
		case "position":
			return parsePosition(rest, options);
		case "interact":
			return parseInteract(rest, options);
		case "sleep":
		case "wake":
		case "reset":
		case "revive":
			return exactly(rest, 0, () =>
				act(options, { kind: verb }),
			);
		case "injuries":
			return exactly(rest, 0, () =>
				forOne(options, (char) => ({
					kind: "list-injuries",
					char,
				})),
			);
		case "bandage":
			return withWord(rest, "injury", (text) =>
				withInteger(text, (injury) =>
					act(options, {
						kind: "bandage",
						injury,
					}),
				),
			);
		case "injure":
			return parseHurt(rest, options);
		default:
			return unknown(["char", verb]);
	}
}

// A group with nothing left but "list".
function parseCatalog(
	group: "item" | "stat",
	list: "list-items" | "list-stats",
	verb: string | undefined,
	rest: readonly string[],
): ParseResult {
	switch (verb) {
		case undefined:
			return ok({ kind: "help", group });
		case "list":
			return exactly(rest, 0, () => ok({ kind: list }));
		default:
			return unknown([group, verb]);
	}
}

function parseWorld(
	verb: string | undefined,
	rest: readonly string[],
): ParseResult {
	switch (verb) {
		case undefined:
			return ok({ kind: "help", group: "world" });
		case "speed":
			return withWord(rest, "speed", (text) =>
				withInteger(text, (speed) =>
					ok({ kind: "speed", speed }),
				),
			);
		case "pause":
		case "resume":
			return exactly(rest, 0, () => ok({ kind: verb }));
		case "wait":
			return withWord(rest, "duration", parseWait);
		default:
			return unknown(["world", verb]);
	}
}

function parseWait(text: string): ParseResult {
	const match = DURATION_PATTERN.exec(text);
	const unit = SECONDS_PER_UNIT[match?.[2] ?? ""];
	return match === null || unit === undefined
		? fail({ kind: "bad-duration", text })
		: ok({ kind: "wait", seconds: Number(match[1]) * unit });
}

function parseSet(rest: readonly string[], options: Options): ParseResult {
	const [stat, points] = rest;
	if (stat === undefined) {
		return fail({ kind: "missing", what: "stat" });
	}
	if (!isOneOf(STAT_CODES, stat)) {
		return fail({ kind: "bad-stat", text: stat });
	}
	if (points === undefined) {
		return fail({ kind: "missing", what: "points" });
	}
	return exactly(rest, 2, () =>
		withInteger(points, (value) =>
			act(options, { kind: "set", stat, points: value }),
		),
	);
}

function parseHurt(rest: readonly string[], options: Options): ParseResult {
	const [part, bleed] = rest;
	if (part === undefined) {
		return fail({ kind: "missing", what: "part" });
	}
	if (!isOneOf(BODY_PARTS, part)) {
		return fail({ kind: "bad-part", text: part });
	}
	if (bleed === undefined) {
		return fail({ kind: "missing", what: "bleed" });
	}
	return exactly(rest, 2, () =>
		withInteger(bleed, (value) =>
			act(options, { kind: "injure", part, bleed: value }),
		),
	);
}

// With no words it reads, with x and y it sets.
function parsePosition(rest: readonly string[], options: Options): ParseResult {
	const [x, y] = rest;
	if (x === undefined) {
		return forOne(options, (char) => ({ kind: "position", char }));
	}
	if (y === undefined) {
		return fail({ kind: "missing", what: "y" });
	}
	const bad = [x, y].find((text) => !LENGTH_PATTERN.test(text));
	return bad !== undefined
		? fail({ kind: "bad-length", text: bad })
		: exactly(rest, 2, () =>
				act(options, {
					kind: "place",
					x: Number(x),
					y: Number(y),
				}),
			);
}

// A number is a person, a word is an item, in any order.
function parseInteract(rest: readonly string[], options: Options): ParseResult {
	const [code, ...words] = rest;
	if (code === undefined) {
		return fail({ kind: "missing", what: "interaction" });
	}
	const people = words.filter((word) => INTEGER_PATTERN.test(word));
	const names = words.filter((word) => !INTEGER_PATTERN.test(word));
	const [person] = people;
	const [name] = names;
	const extra = people[1] ?? names[1];
	if (extra !== undefined) {
		return fail({ kind: "too-many-words", word: extra });
	}
	const target = person === undefined ? null : Number(person);
	return name === undefined
		? interact(options, code, target, null)
		: withRef(name, (item) =>
				interact(options, code, target, item),
			);
}

function interact(
	options: Options,
	code: string,
	target: number | null,
	item: ThingRef | null,
): ParseResult {
	const { part, into, at, turn } = options;
	const interaction = { code, target, item, part, into, at, turn };
	return forOne(options, (char) => ({
		kind: "interact",
		char,
		interaction,
	}));
}

function withRef(
	text: string,
	next: (item: ThingRef) => ParseResult,
): ParseResult {
	const item = parseRef(text);
	return item === null ? fail({ kind: "bad-item", text }) : next(item);
}

function act(options: Options, command: CharacterCommand): ParseResult {
	return forOne(options, (char) => ({ kind: "act", char, command }));
}

function forOne(
	options: Options,
	action: (char: number | null) => Action,
): ParseResult {
	const [char = null, ...others] = options.chars;
	return others.length > 0
		? fail({ kind: "one-character-only" })
		: ok(action(char));
}

function exactly(
	words: readonly string[],
	count: number,
	next: () => ParseResult,
): ParseResult {
	const extra = words[count];
	return extra === undefined
		? next()
		: fail({ kind: "too-many-words", word: extra });
}

function withWord(
	words: readonly string[],
	what: Extract<ParseError, { kind: "missing" }>["what"],
	next: (word: string) => ParseResult,
): ParseResult {
	const [word] = words;
	return word === undefined
		? fail({ kind: "missing", what })
		: exactly(words, 1, () => next(word));
}

function withInteger(
	text: string,
	next: (value: number) => ParseResult,
): ParseResult {
	return INTEGER_PATTERN.test(text)
		? next(Number(text))
		: fail({ kind: "bad-number", text });
}

function unknown(words: readonly string[]): ParseResult {
	return fail({ kind: "unknown-command", words: words.join(" ") });
}

function ok(action: Action): ParseResult {
	return { kind: "ok", action };
}
