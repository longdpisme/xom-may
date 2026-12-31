import {
	type ActError,
	act,
	type CharacterCommand,
	MAX_HEIGHT,
	MIN_HEIGHT,
	newCharacter,
	parseName,
	sameName,
} from "../characters/index.ts";
import type { Rating, Stats } from "../health/index.ts";
import type { Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import { minuteAt } from "../time/index.ts";
import type { Settings } from "./settings.ts";
import { toEvents, type World, type WorldEvent } from "./world.ts";

export const MAX_CHARACTERS = 20;

export type Command =
	| { kind: "create"; name: string; height: number }
	| { kind: "character"; id: number; command: CharacterCommand };

export type CommandError =
	| { kind: "bad-name" }
	| { kind: "bad-height"; min: number; max: number }
	| { kind: "duplicate-name"; name: string }
	| { kind: "too-many-characters"; max: number }
	| { kind: "unknown-character"; id: number }
	| ActError;

export type ApplyResult =
	| { kind: "ok"; world: World; events: readonly WorldEvent[] }
	| { kind: "error"; error: CommandError };

// The fixed data that commands and ticks read.
export type Rules = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly settings: Settings;
};

export function apply(
	world: World,
	rules: Rules,
	command: Command,
): ApplyResult {
	switch (command.kind) {
		case "create":
			return create(world, command, rules.stats);
		case "character":
			return applyTo(
				world,
				rules,
				command.id,
				command.command,
			);
		default:
			return unreachable(command);
	}
}

function create(
	world: World,
	{ name: rawName, height }: Extract<Command, { kind: "create" }>,
	stats: Stats,
): ApplyResult {
	const parsed = parseName(rawName);
	if (parsed.kind === "bad-name") {
		return fail({ kind: "bad-name" });
	}
	if (!isIntegerBetween(height, MIN_HEIGHT, MAX_HEIGHT)) {
		return fail({
			kind: "bad-height",
			min: MIN_HEIGHT,
			max: MAX_HEIGHT,
		});
	}
	const { name } = parsed;
	if (world.characters.some((other) => sameName(other.name, name))) {
		return fail({ kind: "duplicate-name", name });
	}
	if (world.characters.length >= MAX_CHARACTERS) {
		return fail({
			kind: "too-many-characters",
			max: MAX_CHARACTERS,
		});
	}
	const ids = world.characters.map((other) => other.id);
	const id = Math.max(0, ...ids) + 1;
	const character = newCharacter(id, name, height, stats);
	return {
		kind: "ok",
		world: {
			...world,
			characters: [...world.characters, character],
		},
		events: toEvents(world.time, character, [{ kind: "created" }]),
	};
}

function applyTo(
	world: World,
	{ items, stats, settings }: Rules,
	id: number,
	command: CharacterCommand,
): ApplyResult {
	const target = world.characters.find(
		(character) => character.id === id,
	);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const minute = minuteAt(world.time, settings.clock);
	const result = act(target, command, { items, stats, minute });
	if (result.kind === "error") {
		return result;
	}
	return {
		kind: "ok",
		world: {
			...world,
			characters: world.characters.map((other) =>
				other === target ? result.character : other,
			),
		},
		events: toEvents(world.time, result.character, result.events),
	};
}

function fail(error: CommandError): { kind: "error"; error: CommandError } {
	return { kind: "error", error };
}
