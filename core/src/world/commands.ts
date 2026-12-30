import {
	type Character,
	makeId,
	parseName,
	sameName,
} from "../characters/index.ts";
import {
	type Activity,
	consume,
	MAX_POINTS,
	newBody,
	type Stat,
	setStat,
} from "../health/index.ts";
import { consumableOf, type Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import {
	type EventBody,
	toEvents,
	type World,
	type WorldEvent,
} from "./world.ts";

export const MAX_CHARACTERS = 20;

export type CharacterCommand =
	| { kind: "consume"; item: string }
	| { kind: "move"; to: "stand" | "walk" | "run" }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "set"; stat: Stat; points: number }
	| { kind: "reset" };

type DevCommand = Extract<CharacterCommand, { kind: "set" | "reset" }>;

export type Command =
	| { kind: "create"; name: string }
	| { kind: "character"; id: string; command: CharacterCommand };

export type CommandError =
	| { kind: "bad-name" }
	| { kind: "duplicate-name"; name: string }
	| { kind: "too-many-characters"; max: number }
	| { kind: "unknown-character"; id: string }
	| { kind: "unknown-item"; code: string }
	| { kind: "not-consumable"; item: string }
	| { kind: "full"; item: string }
	| { kind: "asleep" }
	| { kind: "already-awake" }
	| { kind: "no-stamina" }
	| { kind: "bad-points" };

export type ApplyResult =
	| { kind: "ok"; world: World; events: readonly WorldEvent[] }
	| { kind: "error"; error: CommandError };

type CharacterResult =
	| { kind: "ok"; character: Character; events: readonly EventBody[] }
	| { kind: "error"; error: CommandError };

export function apply(
	world: World,
	items: readonly Item[],
	command: Command,
): ApplyResult {
	switch (command.kind) {
		case "create":
			return create(world, command.name);
		case "character":
			return applyTo(
				world,
				items,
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
	items: readonly Item[],
	id: string,
	command: CharacterCommand,
): ApplyResult {
	const target = world.characters.find(
		(character) => character.id === id,
	);
	if (target === undefined) {
		return fail({ kind: "unknown-character", id });
	}
	const result =
		target.activity === "sleep"
			? applyAsleep(target, command)
			: applyAwake(target, items, command);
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

function applyAsleep(
	character: Character,
	command: CharacterCommand,
): CharacterResult {
	switch (command.kind) {
		case "wake":
			return changeActivity(character, "stand");
		case "consume":
		case "move":
		case "sleep":
			return fail({ kind: "asleep" });
		case "set":
		case "reset":
			return applyDev(character, command);
		default:
			return unreachable(command);
	}
}

function applyAwake(
	character: Character,
	items: readonly Item[],
	command: CharacterCommand,
): CharacterResult {
	switch (command.kind) {
		case "consume":
			return consumeItem(character, items, command.item);
		case "move":
			return move(character, command.to);
		case "sleep":
			return changeActivity(character, "sleep");
		case "wake":
			return fail({ kind: "already-awake" });
		case "set":
		case "reset":
			return applyDev(character, command);
		default:
			return unreachable(command);
	}
}

function consumeItem(
	character: Character,
	items: readonly Item[],
	code: string,
): CharacterResult {
	const item = items.find((entry) => entry.code === code);
	if (item === undefined) {
		return fail({ kind: "unknown-item", code });
	}
	const consumable = consumableOf(item);
	if (consumable === undefined) {
		return fail({ kind: "not-consumable", item: code });
	}
	const { food, water, minutes } = consumable;
	const meal = { code, food, water, minutes };
	const result = consume(character.body, meal);
	switch (result.kind) {
		case "full":
			return fail({ kind: "full", item: code });
		case "ok":
			return done({ ...character, body: result.body }, [
				{ kind: "consumed", item: code, food, water },
			]);
		default:
			return unreachable(result);
	}
}

function move(
	character: Character,
	to: "stand" | "walk" | "run",
): CharacterResult {
	if (to === "run" && character.body.stamina === 0) {
		return fail({ kind: "no-stamina" });
	}
	return character.activity === to
		? done(character, [])
		: changeActivity(character, to);
}

function changeActivity(character: Character, to: Activity): CharacterResult {
	return done({ ...character, activity: to }, [
		{ kind: "activity", from: character.activity, to },
	]);
}

function applyDev(character: Character, command: DevCommand): CharacterResult {
	switch (command.kind) {
		case "set":
			return setPoints(
				character,
				command.stat,
				command.points,
			);
		case "reset":
			return done(
				{
					...character,
					activity: "stand",
					body: newBody(),
				},
				[{ kind: "reset" }],
			);
		default:
			return unreachable(command);
	}
}

function setPoints(
	character: Character,
	stat: Stat,
	points: number,
): CharacterResult {
	if (!isIntegerBetween(points, 0, MAX_POINTS)) {
		return fail({ kind: "bad-points" });
	}
	const { body, emptied } = setStat(character.body, stat, points);
	return done({ ...character, body }, [
		{ kind: "stat-set", stat, points },
		...emptied.map((empty) => ({
			kind: "empty" as const,
			stat: empty,
		})),
	]);
}

function done(
	character: Character,
	events: readonly EventBody[],
): CharacterResult {
	return { kind: "ok", character, events };
}

function fail(error: CommandError): { kind: "error"; error: CommandError } {
	return { kind: "error", error };
}
