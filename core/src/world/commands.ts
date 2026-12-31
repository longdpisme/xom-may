import {
	type ActError,
	act,
	type Character,
	type CharacterCommand,
	type InteractError,
	type Interaction,
	interact,
	MAX_HEIGHT,
	MIN_HEIGHT,
	newCharacter,
	parseName,
	sameName,
} from "../characters/index.ts";
import type { Rating, Stats } from "../health/index.ts";
import type { Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import { type Space, spawnAt } from "../space/index.ts";
import { minuteAt } from "../time/index.ts";
import type { Settings } from "./settings.ts";
import { toEvents, type World, type WorldEvent } from "./world.ts";

export const MAX_CHARACTERS = 20;

export type Command =
	| { kind: "create"; name: string; height: number }
	| { kind: "character"; id: number; command: CharacterCommand }
	| { kind: "interact"; id: number; target: number; action: Interaction };

export type CommandError =
	| { kind: "bad-name" }
	| { kind: "bad-height"; min: number; max: number }
	| { kind: "duplicate-name"; name: string }
	| { kind: "too-many-characters"; max: number }
	| { kind: "unknown-character"; id: number }
	| ActError
	| InteractError;

export type ApplyResult =
	| { kind: "ok"; world: World; events: readonly WorldEvent[] }
	| { kind: "error"; error: CommandError };

// The fixed data that commands and ticks read.
export type Rules = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly space: Space;
	readonly settings: Settings;
};

export function apply(
	world: World,
	rules: Rules,
	command: Command,
): ApplyResult {
	switch (command.kind) {
		case "create":
			return create(world, command, rules);
		case "character":
			return applyTo(
				world,
				rules,
				command.id,
				command.command,
			);
		case "interact":
			return applyBetween(world, rules, command);
		default:
			return unreachable(command);
	}
}

function create(
	world: World,
	{ name: rawName, height }: Extract<Command, { kind: "create" }>,
	{ stats, space }: Rules,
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
	const character = newCharacter(
		id,
		name,
		height,
		stats,
		spawnAt(space, "start"),
	);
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
	rules: Rules,
	id: number,
	command: CharacterCommand,
): ApplyResult {
	const target = findCharacter(world, id);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const minute = minuteAt(world.time, rules.settings.clock);
	const result = act(target, command, { ...rules, minute });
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

function applyBetween(
	world: World,
	rules: Rules,
	{
		id,
		target: targetId,
		action,
	}: Extract<Command, { kind: "interact" }>,
): ApplyResult {
	const actor = findCharacter(world, id);
	if (actor === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const target = findCharacter(world, targetId);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id: targetId });
	}
	const minute = minuteAt(world.time, rules.settings.clock);
	const result = interact(actor, target, action, { ...rules, minute });
	if (result.kind === "error") {
		return result;
	}
	const changed = [result.actor, result.target];
	return {
		kind: "ok",
		world: {
			...world,
			characters: world.characters.map(
				(other) =>
					changed.find(
						({ character }) =>
							character.id ===
							other.id,
					)?.character ?? other,
			),
		},
		events: changed.flatMap(({ character, events }) =>
			toEvents(world.time, character, events),
		),
	};
}

function findCharacter(world: World, id: number): Character | undefined {
	return world.characters.find((character) => character.id === id);
}

function fail(error: CommandError): { kind: "error"; error: CommandError } {
	return { kind: "error", error };
}
