import type { Character } from "../characters/index.ts";
import {
	ALIVE,
	addInjury,
	type BodyPart,
	bandage,
	consume,
	fallAsleep,
	isWeak,
	type Life,
	MAX_BLEED,
	MAX_INJURIES,
	MAX_POINTS,
	newBody,
	type Stat,
	setStat,
	wakeUp,
} from "../health/index.ts";
import { consumableOf, type Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import { physiqueEvents } from "./tick.ts";
import type { EventBody } from "./world.ts";

type Move = "stand" | "walk" | "run" | "train";

export type CharacterCommand =
	| { kind: "consume"; item: string }
	| { kind: "move"; to: Move }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "bandage"; injury: number }
	| { kind: "revive" }
	| DevCommand;

type DevCommand =
	| { kind: "set"; stat: Stat; points: number }
	| { kind: "hurt"; part: BodyPart; bleed: number }
	| { kind: "reset" };

export type ActError =
	| { kind: "unknown-item"; code: string }
	| { kind: "not-consumable"; item: string }
	| { kind: "full"; item: string }
	| { kind: "asleep" }
	| { kind: "already-awake" }
	| { kind: "no-stamina" }
	| { kind: "too-weak" }
	| { kind: "unconscious" }
	| { kind: "dead" }
	| { kind: "not-unconscious" }
	| { kind: "already-aided" }
	| { kind: "unknown-injury"; injury: number }
	| { kind: "already-bandaged"; injury: number }
	| { kind: "too-many-injuries"; max: number }
	| { kind: "bad-bleed"; max: number }
	| { kind: "bad-points" };

export type ActResult =
	| { kind: "ok"; character: Character; events: readonly EventBody[] }
	| { kind: "error"; error: ActError };

export type ActContext = {
	readonly items: readonly Item[];
	// Game minutes since the start of the world.
	readonly minute: number;
};

export function act(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	const { life } = character;
	switch (life.kind) {
		case "dead":
			return actDead(character, command);
		case "unconscious":
			return actUnconscious(character, life, command);
		case "alive":
			return character.activity === "sleep"
				? actAsleep(character, command, context)
				: actAwake(character, command, context);
		default:
			return unreachable(life);
	}
}

function actDead(character: Character, command: CharacterCommand): ActResult {
	switch (command.kind) {
		case "consume":
		case "move":
		case "sleep":
		case "wake":
		case "bandage":
		case "revive":
			return fail({ kind: "dead" });
		case "set":
		case "hurt":
		case "reset":
			return actDev(character, command);
		default:
			return unreachable(command);
	}
}

function actUnconscious(
	character: Character,
	life: Extract<Life, { kind: "unconscious" }>,
	command: CharacterCommand,
): ActResult {
	switch (command.kind) {
		case "consume":
		case "move":
		case "sleep":
		case "wake":
			return fail({ kind: "unconscious" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return revive(character, life);
		case "set":
		case "hurt":
		case "reset":
			return actDev(character, command);
		default:
			return unreachable(command);
	}
}

function actAsleep(
	character: Character,
	command: CharacterCommand,
	{ minute }: ActContext,
): ActResult {
	switch (command.kind) {
		case "wake":
			return getUp(character, minute);
		case "consume":
		case "move":
		case "sleep":
		case "bandage":
			return fail({ kind: "asleep" });
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "set":
		case "hurt":
		case "reset":
			return actDev(character, command);
		default:
			return unreachable(command);
	}
}

function actAwake(
	character: Character,
	command: CharacterCommand,
	{ items, minute }: ActContext,
): ActResult {
	switch (command.kind) {
		case "consume":
			return consumeItem(character, items, command.item);
		case "move":
			return move(character, command.to);
		case "sleep":
			return goToSleep(character, minute);
		case "wake":
			return fail({ kind: "already-awake" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "set":
		case "hurt":
		case "reset":
			return actDev(character, command);
		default:
			return unreachable(command);
	}
}

function actDev(character: Character, command: DevCommand): ActResult {
	switch (command.kind) {
		case "set":
			return setPoints(
				character,
				command.stat,
				command.points,
			);
		case "hurt":
			return hurt(character, command.part, command.bleed);
		case "reset":
			return reset(character);
		default:
			return unreachable(command);
	}
}

function consumeItem(
	character: Character,
	items: readonly Item[],
	code: string,
): ActResult {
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

function move(character: Character, to: Move): ActResult {
	const { activity, body } = character;
	const isHard = to === "run" || to === "train";
	if (isHard && isWeak(body)) {
		return fail({ kind: "too-weak" });
	}
	if (isHard && body.stamina === 0) {
		return fail({ kind: "no-stamina" });
	}
	return activity === to
		? done(character, [])
		: done({ ...character, activity: to }, [
				{ kind: "activity", from: activity, to },
			]);
}

function goToSleep(character: Character, minute: number): ActResult {
	const { activity, body } = character;
	const rhythm = fallAsleep(body.rhythm, minute);
	return done(
		{ ...character, activity: "sleep", body: { ...body, rhythm } },
		[{ kind: "activity", from: activity, to: "sleep" }],
	);
}

function getUp(character: Character, minute: number): ActResult {
	const { body } = character;
	const rhythm = wakeUp(body.rhythm, minute);
	const events: EventBody[] = [
		{ kind: "activity", from: "sleep", to: "stand" },
	];
	if (rhythm.start !== body.rhythm.start) {
		events.push({ kind: "sleep-window", start: rhythm.start });
	}
	return done(
		{ ...character, activity: "stand", body: { ...body, rhythm } },
		events,
	);
}

function bandageOne(character: Character, id: number): ActResult {
	const { body } = character;
	const target = body.injuries.find((injury) => injury.id === id);
	if (target === undefined) {
		return fail({ kind: "unknown-injury", injury: id });
	}
	if (target.care.kind === "bandaged") {
		return fail({ kind: "already-bandaged", injury: id });
	}
	const injuries = body.injuries.map((injury) =>
		injury === target ? bandage(injury) : injury,
	);
	return done({ ...character, body: { ...body, injuries } }, [
		{ kind: "bandaged", part: target.part },
	]);
}

function revive(
	character: Character,
	life: Extract<Life, { kind: "unconscious" }>,
): ActResult {
	if (life.aided) {
		return fail({ kind: "already-aided" });
	}
	const { body } = character;
	const injuries = body.injuries.map(bandage);
	return done(
		{
			...character,
			life: { ...life, aided: true },
			body: { ...body, injuries },
		},
		[{ kind: "aided" }],
	);
}

function setPoints(
	character: Character,
	stat: Stat,
	points: number,
): ActResult {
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
		...physiqueEvents(character.body, body),
	]);
}

function hurt(character: Character, part: BodyPart, bleed: number): ActResult {
	if (!isIntegerBetween(bleed, 1, MAX_BLEED)) {
		return fail({ kind: "bad-bleed", max: MAX_BLEED });
	}
	const { body } = character;
	if (body.injuries.length >= MAX_INJURIES) {
		return fail({ kind: "too-many-injuries", max: MAX_INJURIES });
	}
	const injuries = addInjury(body.injuries, part, bleed);
	return done({ ...character, body: { ...body, injuries } }, [
		{ kind: "injured", part, bleed },
	]);
}

function reset(character: Character): ActResult {
	const body = newBody();
	return done({ ...character, activity: "stand", life: ALIVE, body }, [
		{ kind: "reset" },
		...physiqueEvents(character.body, body),
	]);
}

function done(character: Character, events: readonly EventBody[]): ActResult {
	return { kind: "ok", character, events };
}

function fail(error: ActError): { kind: "error"; error: ActError } {
	return { kind: "error", error };
}
