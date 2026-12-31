import {
	type ActError,
	act,
	type Character,
	type CharacterCommand,
	holdProblem,
	type InteractError,
	interact,
	MAX_HEIGHT,
	MIN_HEIGHT,
	newCharacter,
	parseName,
	sameName,
} from "../characters/index.ts";
import type { Rating, Stats } from "../health/index.ts";
import type { Interaction, InteractionRule } from "../interactions/index.ts";
import type { Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import { addThing, MAX_THINGS, moveThing } from "../things/index.ts";
import { minuteAt } from "../time/index.ts";
import type { Settings } from "./settings.ts";
import { toEvents, type World, type WorldEvent } from "./world.ts";

export const MAX_CHARACTERS = 20;

export type Command =
	| { kind: "create"; name: string; height: number }
	| { kind: "character"; id: number; command: CharacterCommand }
	| { kind: "interact"; id: number; interaction: Interaction }
	// Dev: out of nothing, until nature makes some.
	| { kind: "create-item"; id: number; item: string };

export type CommandError =
	| { kind: "bad-name" }
	| { kind: "bad-height"; min: number; max: number }
	| { kind: "duplicate-name"; name: string }
	| { kind: "too-many-characters"; max: number }
	| { kind: "unknown-character"; id: number }
	| { kind: "too-many-items"; max: number }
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
	readonly interactions: readonly InteractionRule[];
	readonly settings: Settings;
};

// With the range check off, everything reaches everywhere.
export function reachingInteractions({
	interactions,
	settings,
}: Rules): readonly InteractionRule[] {
	return settings.checks.range
		? interactions
		: interactions.map((rule) => ({
				...rule,
				range: Number.POSITIVE_INFINITY,
			}));
}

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
		case "create-item":
			return createItem(world, rules, command);
		default:
			return unreachable(command);
	}
}

function create(
	world: World,
	{ name: rawName, height }: Extract<Command, { kind: "create" }>,
	{ stats }: Rules,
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
	{ id, interaction }: Extract<Command, { kind: "interact" }>,
): ApplyResult {
	const actor = findCharacter(world, id);
	if (actor === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const targetId = interaction.target ?? id;
	const target = findCharacter(world, targetId);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id: targetId });
	}
	const minute = minuteAt(world.time, rules.settings.clock);
	const result = interact(actor, target, interaction, {
		...rules,
		interactions: reachingInteractions(rules),
		things: world.things,
		minute,
	});
	if (result.kind === "error") {
		return result;
	}
	const { changed, things } = result;
	return {
		kind: "ok",
		world: {
			...world,
			things,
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

// Into a free hand, or on the ground when it does not fit there.
function createItem(
	world: World,
	rules: Rules,
	{ id, item: code }: Extract<Command, { kind: "create-item" }>,
): ApplyResult {
	const person = findCharacter(world, id);
	if (person === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	if (!rules.items.some((item) => item.code === code)) {
		return fail({ kind: "unknown-item", code });
	}
	if (world.things.length >= MAX_THINGS) {
		return fail({ kind: "too-many-items", max: MAX_THINGS });
	}
	const at = person.position;
	const things = addThing(world.things, code, { kind: "ground", at });
	const made = things.at(-1);
	const isHeld =
		made !== undefined &&
		holdProblem(person, made, { ...rules, things }) === null;
	return {
		kind: "ok",
		world: {
			...world,
			things: isHeld
				? moveThing(things, made.id, {
						kind: "held",
						by: id,
					})
				: things,
		},
		events: toEvents(world.time, person, [
			{ kind: "item-created", item: code },
		]),
	};
}

function findCharacter(world: World, id: number): Character | undefined {
	return world.characters.find((character) => character.id === id);
}

function fail(error: CommandError): { kind: "error"; error: CommandError } {
	return { kind: "error", error };
}
