import {
	BODY_PARTS,
	type BodyPart,
	type CharacterCommand,
	DEFAULT_HEIGHT,
	type Interaction,
	STAT_CODES,
	type StatCode,
} from "@city/core";

// chars: ids typed with --char.
// Empty means the selected character, or everyone for events.
export type Topic =
	| { kind: "time" }
	| { kind: "body"; chars: readonly number[] }
	| { kind: "event"; chars: readonly number[] };

// compact: like screen, without charts.
export type Style = "screen" | "compact" | "lines";

export type Action =
	| { kind: "help"; group: Group | null }
	| { kind: "show"; topic: Topic }
	| { kind: "watch"; topic: Topic; style: Style }
	| { kind: "create"; name: string; height: number }
	| { kind: "list-characters" }
	| { kind: "switch"; id: number }
	| { kind: "act"; char: number | null; command: CharacterCommand }
	| {
			kind: "interact";
			char: number | null;
			interaction: Interaction;
	  }
	| { kind: "where"; char: number | null }
	| { kind: "list-injuries"; char: number | null }
	| { kind: "list-items" }
	| { kind: "list-stats" }
	| { kind: "speed"; speed: number }
	| { kind: "pause" }
	| { kind: "resume" }
	| { kind: "wait"; seconds: number };

export const GROUPS = [
	"time",
	"char",
	"body",
	"stat",
	"item",
	"event",
	"world",
] as const;
export type Group = (typeof GROUPS)[number];

export type ParseError =
	| { kind: "unknown-command"; words: string }
	| { kind: "unknown-option"; option: string }
	| { kind: "option-not-allowed"; option: string }
	| { kind: "missing-option-value"; option: string; needs: string }
	| { kind: "option-without-watch"; option: string }
	| { kind: "log-with-compact" }
	| { kind: "one-character-only" }
	| {
			kind: "missing";
			what:
				| "name"
				| "id"
				| "item"
				| "stat"
				| "points"
				| "injury"
				| "part"
				| "bleed"
				| "speed"
				| "duration"
				| "x"
				| "y";
	  }
	| { kind: "too-many-words"; word: string }
	| { kind: "bad-stat"; text: string }
	| { kind: "bad-part"; text: string }
	| { kind: "bad-number"; text: string }
	| { kind: "bad-length"; text: string }
	| { kind: "bad-duration"; text: string };

export type ParseResult =
	{ kind: "ok"; action: Action } | { kind: "error"; error: ParseError };

type Options = {
	readonly watch: boolean;
	readonly log: boolean;
	readonly compact: boolean;
	readonly chars: readonly number[];
	readonly height: number | null;
	// The other character, to use an item on.
	readonly on: number | null;
};
type OptionName =
	"--watch" | "--log" | "--compact" | "--char" | "--height" | "--on";
type Split =
	| { kind: "ok"; words: readonly string[]; options: Options }
	| { kind: "error"; error: ParseError };

const SECONDS_PER_UNIT: Readonly<Record<string, number>> = {
	s: 1,
	m: 60,
	h: 3600,
};
const DURATION_PATTERN = /^(\d+)([smh])$/;
const LENGTH_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;
const USE_VERBS = ["use", "eat", "drink"] as const;
const INTEGER_PATTERN = /^-?\d+$/;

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
			return parseCatalog("item", "list-items", verb, rest);
		case "stat":
			return parseCatalog("stat", "list-stats", verb, rest);
		case "world":
			return parseWorld(verb, rest);
		default:
			return unknown(words);
	}
}

function splitOptions(args: readonly string[]): Split {
	const words: string[] = [];
	let options: Options = {
		watch: false,
		log: false,
		compact: false,
		chars: [],
		height: null,
		on: null,
	};
	const parts = args.flatMap(splitValue);
	for (let i = 0; i < parts.length; i++) {
		const arg = parts[i] ?? "";
		if (arg === "--watch") {
			options = { ...options, watch: true };
		} else if (arg === "--log") {
			options = { ...options, log: true };
		} else if (arg === "--compact") {
			options = { ...options, compact: true };
		} else if (arg === "--char") {
			const ids = integersOf(
				arg,
				parts[++i],
				"a character ID",
			);
			if (ids.kind === "error") {
				return ids;
			}
			const chars = [...options.chars, ...ids.values];
			options = { ...options, chars: [...new Set(chars)] };
		} else if (arg === "--height") {
			const height = integerOf(
				arg,
				parts[++i],
				"a height in cm",
			);
			if (height.kind === "error") {
				return height;
			}
			options = { ...options, height: height.value };
		} else if (arg === "--on") {
			const on = integerOf(arg, parts[++i], "a character ID");
			if (on.kind === "error") {
				return on;
			}
			options = { ...options, on: on.value };
		} else if (arg.startsWith("--")) {
			return fail({ kind: "unknown-option", option: arg });
		} else {
			words.push(arg);
		}
	}
	return { kind: "ok", words, options };
}

// "--char=1" is "--char 1".
function splitValue(arg: string): readonly string[] {
	const match = /^(--(?:char|height|on))=(.*)$/.exec(arg);
	return match === null ? [arg] : [match[1] ?? "", match[2] ?? ""];
}

function integersOf(
	option: OptionName,
	value: string | undefined,
	needs: string,
):
	| { kind: "ok"; values: readonly number[] }
	| { kind: "error"; error: ParseError } {
	const texts = (value ?? "").split(",").filter((text) => text !== "");
	if (texts.length === 0 || value?.startsWith("--")) {
		return fail({ kind: "missing-option-value", option, needs });
	}
	const bad = texts.find((text) => !INTEGER_PATTERN.test(text));
	return bad === undefined
		? { kind: "ok", values: texts.map(Number) }
		: fail({ kind: "bad-number", text: bad });
}

function integerOf(
	option: OptionName,
	value: string | undefined,
	needs: string,
): { kind: "ok"; value: number } | { kind: "error"; error: ParseError } {
	const result = integersOf(option, value, needs);
	if (result.kind === "error") {
		return result;
	}
	const [first, ...others] = result.values;
	return first === undefined || others.length > 0
		? fail({ kind: "bad-number", text: value ?? "" })
		: { kind: "ok", value: first };
}

function findMisusedOption(
	group: string,
	verb: string | undefined,
	options: Options,
): OptionName | null {
	const isView =
		verb === undefined && ["time", "body", "event"].includes(group);
	const actsOnCharacter =
		(group === "char" &&
			!["create", "list", "switch"].includes(verb ?? "")) ||
		group === "body" ||
		group === "event";
	if (options.watch && !isView) {
		return "--watch";
	}
	if (options.log && (!isView || group === "event")) {
		return "--log";
	}
	if (options.compact && (!isView || group !== "body")) {
		return "--compact";
	}
	if (
		options.height !== null &&
		!(group === "char" && verb === "create")
	) {
		return "--height";
	}
	const usesItem =
		group === "char" && USE_VERBS.some((name) => name === verb);
	if (options.on !== null && !usesItem) {
		return "--on";
	}
	return options.chars.length > 0 && !actsOnCharacter ? "--char" : null;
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
			return withWord(rest, "item", (item) =>
				interact(options, {
					kind: "use",
					item,
					target: options.on,
				}),
			);
		case "stand":
		case "walk":
		case "run":
		case "train":
			return exactly(rest, 0, () =>
				act(options, { kind: "move", to: verb }),
			);
		case "move":
			return parseMove(rest, options);
		case "where":
			return exactly(rest, 0, () =>
				forOne(options, (char) => ({
					kind: "where",
					char,
				})),
			);
		case "hit":
			return parseHit(rest, options);
		case "revive":
			return rest.length === 0
				? act(options, { kind: "revive" })
				: withTarget(rest, options, (target) => ({
						kind: "revive",
						target,
					}));
		case "touch":
		case "push":
			return withTarget(rest, options, (target) => ({
				kind: verb,
				target,
			}));
		case "sleep":
		case "wake":
		case "reset":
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

// A group whose only command is "list".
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
	if (!isStat(stat)) {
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
	if (!isBodyPart(part)) {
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

function parseMove(rest: readonly string[], options: Options): ParseResult {
	const [x, y] = rest;
	if (x === undefined || y === undefined) {
		const what = x === undefined ? "x" : "y";
		return fail({ kind: "missing", what });
	}
	const bad = [x, y].find((text) => !LENGTH_PATTERN.test(text));
	return bad !== undefined
		? fail({ kind: "bad-length", text: bad })
		: exactly(rest, 2, () =>
				act(options, {
					kind: "go",
					x: Number(x),
					y: Number(y),
				}),
			);
}

function parseHit(rest: readonly string[], options: Options): ParseResult {
	const [target, part = "torso", ...extra] = rest;
	if (!isBodyPart(part)) {
		return fail({ kind: "bad-part", text: part });
	}
	const words = target === undefined ? [] : [target, ...extra];
	return withTarget(words, options, (target) => ({
		kind: "hit",
		target,
		part,
	}));
}

function withTarget(
	words: readonly string[],
	options: Options,
	interactionFor: (target: number) => Interaction,
): ParseResult {
	return withWord(words, "id", (text) =>
		withInteger(text, (target) =>
			interact(options, interactionFor(target)),
		),
	);
}

function interact(options: Options, interaction: Interaction): ParseResult {
	return forOne(options, (char) => ({
		kind: "interact",
		char,
		interaction,
	}));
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

function isBodyPart(text: string): text is BodyPart {
	return BODY_PARTS.some((part) => part === text);
}

function isStat(text: string): text is StatCode {
	return STAT_CODES.some((stat) => stat === text);
}

function unknown(words: readonly string[]): ParseResult {
	return fail({ kind: "unknown-command", words: words.join(" ") });
}

function ok(action: Action): ParseResult {
	return { kind: "ok", action };
}

function fail(error: ParseError): { kind: "error"; error: ParseError } {
	return { kind: "error", error };
}
