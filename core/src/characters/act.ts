import {
	ALIVE,
	addInjury,
	addMeal,
	type Body,
	type BodyPart,
	bandage,
	calmMeals,
	faintOf,
	fallAsleep,
	isEmpty,
	isExhausted,
	isWeak,
	MAX_BLEED,
	MAX_INJURIES,
	newBody,
	type StatCode,
	type Stats,
	setStat,
	viewEffects,
	wakeUp,
} from "../health/index.ts";
import { consumableOf, type Item } from "../items/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import type { Character } from "./character.ts";
import type { EventBody } from "./events.ts";
import { faintEvents, lieDown, signEvents } from "./tick.ts";

type Move = "stand" | "walk" | "run" | "train";

export type CharacterCommand =
	| { kind: "use"; item: string }
	| { kind: "move"; to: Move }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "bandage"; injury: number }
	| { kind: "revive" }
	| DevCommand;

type DevCommand =
	| { kind: "set"; stat: StatCode; points: number }
	| { kind: "injure"; part: BodyPart; bleed: number }
	| { kind: "reset" };

export type ActError =
	| { kind: "unknown-item"; code: string }
	| { kind: "not-usable"; item: string }
	| { kind: "full"; item: string }
	| { kind: "asleep" }
	| { kind: "already-awake" }
	| { kind: "no-stamina" }
	| { kind: "too-weak" }
	| { kind: "too-tired" }
	| { kind: "unconscious" }
	| { kind: "dead" }
	| { kind: "not-unconscious" }
	| { kind: "already-reviving" }
	| { kind: "unknown-injury"; injury: number }
	| { kind: "already-bandaged"; injury: number }
	| { kind: "too-many-injuries"; max: number }
	| { kind: "bad-bleed"; max: number }
	| { kind: "bad-points"; min: number; max: number }
	| { kind: "stat-disabled"; name: string };

export type ActResult =
	| { kind: "ok"; character: Character; events: readonly EventBody[] }
	| { kind: "error"; error: ActError };

export type ActContext = {
	readonly items: readonly Item[];
	readonly stats: Stats;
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
			return actDead(character, command, context.stats);
		case "alive":
			return actAlive(character, command, context);
		default:
			return unreachable(life);
	}
}

function actAlive(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	if (faintOf(character.body, context.stats) !== null) {
		return actUnconscious(character, command, context.stats);
	}
	return character.activity === "sleep"
		? actAsleep(character, command, context)
		: actAwake(character, command, context);
}

function actDead(
	character: Character,
	command: CharacterCommand,
	stats: Stats,
): ActResult {
	switch (command.kind) {
		case "use":
		case "move":
		case "sleep":
		case "wake":
		case "bandage":
		case "revive":
			return fail({ kind: "dead" });
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, stats);
		default:
			return unreachable(command);
	}
}

function actUnconscious(
	character: Character,
	command: CharacterCommand,
	stats: Stats,
): ActResult {
	switch (command.kind) {
		case "use":
		case "move":
		case "sleep":
		case "wake":
			return fail({ kind: "unconscious" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return revive(character);
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, stats);
		default:
			return unreachable(command);
	}
}

function actAsleep(
	character: Character,
	command: CharacterCommand,
	{ minute, stats }: ActContext,
): ActResult {
	switch (command.kind) {
		case "wake":
			return getUp(character, minute);
		case "use":
		case "move":
		case "sleep":
		case "bandage":
			return fail({ kind: "asleep" });
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, stats);
		default:
			return unreachable(command);
	}
}

function actAwake(
	character: Character,
	command: CharacterCommand,
	{ items, minute, stats }: ActContext,
): ActResult {
	switch (command.kind) {
		case "use":
			return useItem(character, items, command.item, stats);
		case "move":
			return move(character, command.to, stats);
		case "sleep":
			return goToSleep(character, minute);
		case "wake":
			return fail({ kind: "already-awake" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, stats);
		default:
			return unreachable(command);
	}
}

function actDev(
	character: Character,
	command: DevCommand,
	stats: Stats,
): ActResult {
	switch (command.kind) {
		case "set":
			return setPoints(
				character,
				command.stat,
				command.points,
				stats,
			);
		case "injure":
			return injure(character, command.part, command.bleed);
		case "reset":
			return reset(character, stats);
		default:
			return unreachable(command);
	}
}

function useItem(
	character: Character,
	items: readonly Item[],
	code: string,
	stats: Stats,
): ActResult {
	const item = items.find((entry) => entry.code === code);
	if (item === undefined) {
		return fail({ kind: "unknown-item", code });
	}
	const consumable = consumableOf(item);
	if (consumable === undefined) {
		return fail({ kind: "not-usable", item: code });
	}
	const { effects, minutes } = consumable;
	const meal = { code, minutes, effects };
	const result = addMeal(character.body, meal, stats);
	switch (result.kind) {
		case "full":
			return fail({ kind: "full", item: code });
		case "ok":
			return done({ ...character, body: result.body }, [
				{
					kind: "used",
					item: code,
					effects: viewEffects(effects, stats),
				},
			]);
		default:
			return unreachable(result);
	}
}

function move(character: Character, to: Move, stats: Stats): ActResult {
	const { activity, body } = character;
	const isHard = to === "run" || to === "train";
	if (isHard && isWeak(body, stats)) {
		return fail({ kind: "too-weak" });
	}
	if (isHard && isExhausted(body, stats)) {
		return fail({ kind: "too-tired" });
	}
	if (isHard && isEmpty(body, stats, "stamina")) {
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

function revive(character: Character): ActResult {
	const { body } = character;
	if (body.reviving) {
		return fail({ kind: "already-reviving" });
	}
	const next: Body = {
		...body,
		injuries: body.injuries.map(bandage),
		meals: calmMeals(body.meals),
		reviving: true,
	};
	return done({ ...character, body: next }, [{ kind: "reviving" }]);
}

function setPoints(
	character: Character,
	stat: StatCode,
	points: number,
	stats: Stats,
): ActResult {
	const { name, enabled, min, max } = stats[stat];
	if (!enabled) {
		return fail({ kind: "stat-disabled", name });
	}
	if (!isIntegerBetween(points, min, max)) {
		return fail({ kind: "bad-points", min, max });
	}
	const { body, emptied } = setStat(character.body, stat, points, stats);
	return done(lieDown({ ...character, body }, stats), [
		{ kind: "stat-set", stat, points },
		...emptied.map((empty) => ({
			kind: "empty" as const,
			stat: empty,
		})),
		...faintEvents(character.body, body, character.life, stats),
		...signEvents(character.body, body, stats),
	]);
}

function injure(
	character: Character,
	part: BodyPart,
	bleed: number,
): ActResult {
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

function reset(character: Character, stats: Stats): ActResult {
	const body = newBody(stats);
	return done({ ...character, activity: "stand", life: ALIVE, body }, [
		{ kind: "reset" },
		...signEvents(character.body, body, stats),
	]);
}

function done(character: Character, events: readonly EventBody[]): ActResult {
	return { kind: "ok", character, events };
}

function fail(error: ActError): { kind: "error"; error: ActError } {
	return { kind: "error", error };
}
