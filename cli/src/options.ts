import {
	BODY_PARTS,
	type BodyPart,
	type Cell,
	isOneOf,
	type ThingRef,
	type Turn,
} from "@city/core";
import type { ParseError } from "./action.ts";
import { parseCell, parseRef, parseTurn } from "./refs.ts";

export type Options = {
	readonly watch: boolean;
	readonly log: boolean;
	readonly compact: boolean;
	readonly chars: readonly number[];
	readonly height: number | null;
	readonly part: BodyPart | null;
	readonly into: ThingRef | null;
	readonly at: Cell | null;
	readonly turn: Turn | null;
};

type OptionName =
	| "--watch"
	| "--log"
	| "--compact"
	| "--char"
	| "--height"
	| "--part"
	| "--into"
	| "--at"
	| "--rot";

type Split =
	| { kind: "ok"; words: readonly string[]; options: Options }
	| { kind: "error"; error: ParseError };

export const INTEGER_PATTERN = /^-?\d+$/;

export function splitOptions(args: readonly string[]): Split {
	const words: string[] = [];
	let options: Options = {
		watch: false,
		log: false,
		compact: false,
		chars: [],
		height: null,
		part: null,
		into: null,
		at: null,
		turn: null,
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
		} else if (arg.startsWith("--")) {
			const next = withValue(options, arg, parts[++i]);
			if (next.kind === "error") {
				return next;
			}
			options = next.options;
		} else {
			words.push(arg);
		}
	}
	return { kind: "ok", words, options };
}

function withValue(
	options: Options,
	option: string,
	value: string | undefined,
): { kind: "ok"; options: Options } | { kind: "error"; error: ParseError } {
	switch (option) {
		case "--char": {
			const ids = integersOf(option, value, "a character ID");
			if (ids.kind === "error") {
				return ids;
			}
			const all = new Set([...options.chars, ...ids.values]);
			return {
				kind: "ok",
				options: { ...options, chars: [...all] },
			};
		}
		case "--height": {
			const height = integerOf(
				option,
				value,
				"a height in cm",
			);
			return height.kind === "error"
				? height
				: {
						kind: "ok",
						options: {
							...options,
							height: height.value,
						},
					};
		}
		case "--part":
			return parsed(
				options,
				"part",
				"bad-part",
				(text) =>
					isOneOf(BODY_PARTS, text) ? text : null,
				value,
			);
		case "--into":
			return parsed(
				options,
				"into",
				"bad-item",
				parseRef,
				value,
			);
		case "--at":
			return parsed(
				options,
				"at",
				"bad-cell",
				parseCell,
				value,
			);
		case "--rot":
			return parsed(
				options,
				"turn",
				"bad-turn",
				parseTurn,
				value,
			);
		default:
			return fail({ kind: "unknown-option", option });
	}
}

function parsed<K extends "part" | "into" | "at" | "turn">(
	options: Options,
	key: K,
	problem: "bad-item" | "bad-part" | "bad-cell" | "bad-turn",
	parse: (text: string) => Options[K],
	text = "",
): { kind: "ok"; options: Options } | { kind: "error"; error: ParseError } {
	const value = parse(text);
	return value === null
		? fail({ kind: problem, text })
		: { kind: "ok", options: { ...options, [key]: value } };
}

// "--char=1" is "--char 1".
function splitValue(arg: string): readonly string[] {
	const match = /^(--(?:char|height|part|into|at|rot))=(.*)$/.exec(arg);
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

export function findMisusedOption(
	group: string,
	verb: string | undefined,
	options: Options,
): OptionName | null {
	const isView =
		verb === undefined && ["time", "body", "event"].includes(group);
	const actsOnCharacter =
		(group === "char" &&
			!["create", "list", "switch"].includes(verb ?? "")) ||
		(group === "item" && verb === "create") ||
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
	const interacts = group === "char" && verb === "interact";
	const extras: readonly (readonly [OptionName, unknown])[] = [
		["--part", options.part],
		["--into", options.into],
		["--at", options.at],
		["--rot", options.turn],
	];
	const extra = extras.find(([, value]) => value !== null);
	if (extra !== undefined && !interacts) {
		return extra[0];
	}
	return options.chars.length > 0 && !actsOnCharacter ? "--char" : null;
}

export function fail(error: ParseError): { kind: "error"; error: ParseError } {
	return { kind: "error", error };
}
