import {
	addInjury,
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
	type StatCode,
	type Stats,
	setStat,
	wakeUp,
} from "../health/index.ts";
import { isIntegerBetween, unreachable } from "../shared/index.ts";
import { isOnPlane, MAX_COORDINATE, MM_PER_METER } from "../space/index.ts";
import { type Character, newCharacter } from "./character.ts";
import type { Done, EventBody } from "./events.ts";
import { faintEvents, lieDown, signEvents } from "./tick.ts";

type Move = "stand" | "walk" | "run" | "train";

export type CharacterCommand =
	| { kind: "move"; to: Move }
	| { kind: "sleep" }
	| { kind: "wake" }
	| { kind: "bandage"; injury: number }
	| { kind: "revive" }
	| DevCommand;

type DevCommand =
	// Meters. At once, however far.
	| { kind: "place"; x: number; y: number }
	| { kind: "set"; stat: StatCode; points: number }
	| { kind: "injure"; part: BodyPart; bleed: number }
	| { kind: "reset" };

export type ActError =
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
	| { kind: "stat-disabled"; name: string }
	| { kind: "off-plane"; max: number };

type ActDone = Done & { readonly kind: "ok" };
export type ActResult = ActDone | { kind: "error"; error: ActError };

export type ActContext = {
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
			return actDead(character, command, context);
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
		return actUnconscious(character, command, context);
	}
	return character.activity === "sleep"
		? actAsleep(character, command, context)
		: actAwake(character, command, context);
}

function actDead(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	switch (command.kind) {
		case "move":
		case "sleep":
		case "wake":
		case "bandage":
		case "revive":
			return fail({ kind: "dead" });
		case "place":
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, context);
		default:
			return unreachable(command);
	}
}

function actUnconscious(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	switch (command.kind) {
		case "move":
		case "sleep":
		case "wake":
			return fail({ kind: "unconscious" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return reviveBody(character);
		case "place":
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, context);
		default:
			return unreachable(command);
	}
}

function actAsleep(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	switch (command.kind) {
		case "wake":
			return getUp(character, context.minute);
		case "move":
		case "sleep":
		case "bandage":
			return fail({ kind: "asleep" });
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "place":
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, context);
		default:
			return unreachable(command);
	}
}

function actAwake(
	character: Character,
	command: CharacterCommand,
	context: ActContext,
): ActResult {
	switch (command.kind) {
		case "move":
			return move(character, command.to, context.stats);
		case "sleep":
			return goToSleep(character, context.minute);
		case "wake":
			return fail({ kind: "already-awake" });
		case "bandage":
			return bandageOne(character, command.injury);
		case "revive":
			return fail({ kind: "not-unconscious" });
		case "place":
		case "set":
		case "injure":
		case "reset":
			return actDev(character, command, context);
		default:
			return unreachable(command);
	}
}

function actDev(
	character: Character,
	command: DevCommand,
	context: ActContext,
): ActResult {
	switch (command.kind) {
		case "place":
			return place(character, command);
		case "set":
			return setPoints(
				character,
				command.stat,
				command.points,
				context.stats,
			);
		case "injure":
			return injure(character, command.part, command.bleed);
		case "reset":
			return reset(character, context);
		default:
			return unreachable(command);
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
		{
			...character,
			activity: "sleep",
			body: { ...body, rhythm },
		},
		[{ kind: "activity", from: activity, to: "sleep" }],
	);
}

export function getUp(character: Character, minute: number): ActDone {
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

// Of an unconscious one: who calls this checks that.
export function reviveBody(character: Character): ActResult {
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

function place(
	character: Character,
	{ x, y }: Extract<DevCommand, { kind: "place" }>,
): ActResult {
	const position = {
		x: Math.round(x * MM_PER_METER),
		y: Math.round(y * MM_PER_METER),
	};
	return isOnPlane(position)
		? done({ ...character, position }, [
				{ kind: "placed", at: position },
			])
		: fail({ kind: "off-plane", max: MAX_COORDINATE });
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

function reset(
	{ id, name, height, body: before }: Character,
	{ stats }: ActContext,
): ActResult {
	const next = newCharacter(id, name, height, stats);
	return done(next, [
		{ kind: "reset" },
		...signEvents(before, next.body, stats),
	]);
}

function done(character: Character, events: readonly EventBody[]): ActDone {
	return { kind: "ok", character, events };
}

function fail(error: ActError): { kind: "error"; error: ActError } {
	return { kind: "error", error };
}
