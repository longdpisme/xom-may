import {
	type Character,
	makeId,
	parseName,
	sameName,
} from "../characters/index.ts";
import { ALIVE, newBody } from "../health/index.ts";
import type { Item } from "../items/index.ts";
import { unreachable } from "../shared/index.ts";
import { minuteAt } from "../time/index.ts";
import { type ActError, act, type CharacterCommand } from "./act.ts";
import type { Settings } from "./settings.ts";
import { toEvents, type World, type WorldEvent } from "./world.ts";

export const MAX_CHARACTERS = 20;

export type Command =
	| { kind: "create"; name: string }
	| { kind: "character"; id: string; command: CharacterCommand };

export type CommandError =
	| { kind: "bad-name" }
	| { kind: "duplicate-name"; name: string }
	| { kind: "too-many-characters"; max: number }
	| { kind: "unknown-character"; id: string }
	| ActError;

export type ApplyResult =
	| { kind: "ok"; world: World; events: readonly WorldEvent[] }
	| { kind: "error"; error: CommandError };

// The fixed data that commands read.
export type Rules = {
	readonly items: readonly Item[];
	readonly settings: Pick<Settings, "clock">;
};

export function apply(
	world: World,
	rules: Rules,
	command: Command,
): ApplyResult {
	switch (command.kind) {
		case "create":
			return create(world, command.name);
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

function create(world: World, rawName: string): ApplyResult {
	const parsed = parseName(rawName);
	if (parsed.kind === "bad-name") {
		return fail({ kind: "bad-name" });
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
	const taken = world.characters.map((other) => other.id);
	const character: Character = {
		id: makeId(name, taken),
		name,
		activity: "stand",
		life: ALIVE,
		body: newBody(),
	};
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
	{ items, settings }: Rules,
	id: string,
	command: CharacterCommand,
): ApplyResult {
	const target = world.characters.find(
		(character) => character.id === id,
	);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const minute = minuteAt(world.time, settings.clock);
	const result = act(target, command, { items, minute });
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
