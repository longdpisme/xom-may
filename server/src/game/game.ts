import {
	advance,
	apply,
	type Character,
	type CharacterCommand,
	type Command,
	clock,
	conditions,
	currentGauges,
	type Item,
	isIntegerBetween,
	MAX_SPEED,
	physique,
	type Rules,
	type Settings,
	unreachable,
	type World,
	type WorldEvent,
} from "@city/core";
import type {
	BodyView,
	CharacterView,
	CharRef,
	EventView,
	Request,
	Response,
	ServerError,
} from "@city/protocol";
import { emptyHistory, type History, missedSince, record } from "./history.ts";

const RECENT_COUNT = 20;
const MAX_WAIT_SECONDS = 24 * 60 * 60;

export type Pace = { kind: "running" } | { kind: "paused" };

export type Game = {
	readonly settings: Settings;
	readonly items: readonly Item[];
	readonly world: World;
	readonly speed: number;
	readonly pace: Pace;
	readonly history: History;
};

export type Change = {
	readonly game: Game;
	readonly fresh: readonly EventView[];
};
export type Handled = Change & { readonly response: Response };

export function openGame(
	settings: Settings,
	items: readonly Item[],
	world: World,
): Change {
	const game: Game = {
		settings,
		items,
		world,
		speed: settings.speed,
		pace: { kind: "running" },
		history: emptyHistory(),
	};
	if (world.characters.length > 0) {
		return { game, fresh: [] };
	}
	const result = apply(
		world,
		{ items, settings },
		{
			kind: "create",
			name: settings.mainCharacter,
		},
	);
	return result.kind === "ok"
		? commit(game, result)
		: { game, fresh: [] };
}

export function beat(game: Game): Change {
	switch (game.pace.kind) {
		case "paused":
			return { game, fresh: [] };
		case "running":
			return commit(
				game,
				advance(game.world, game.settings, game.speed),
			);
		default:
			return unreachable(game.pace);
	}
}

export function handle(game: Game, request: Request): Handled {
	switch (request.kind) {
		case "time":
			return reply(game, {
				kind: "time",
				clock: clock(game.world, game.settings.clock),
				tickRate: game.settings.tickRate,
			});
		case "items":
			return reply(game, {
				kind: "items",
				items: game.items,
			});
		case "characters":
			return reply(game, {
				kind: "characters",
				characters: game.world.characters.map(
					toCharacterView,
				),
			});
		case "bodies":
			return reply(game, viewBodies(game, request.chars));
		case "recent-events":
			return reply(game, recentEvents(game, request.chars));
		case "events-after":
			return reply(
				game,
				eventsAfter(
					game,
					request.after ?? game.history.last,
					request.chars,
				),
			);
		case "create":
			return create(game, request.name);
		case "act":
			return act(game, request.char, request.command);
		case "speed":
			return setSpeed(game, request.speed);
		case "pause":
			return pause(game);
		case "resume":
			return resume(game);
		case "wait":
			return wait(game, request.seconds);
		default:
			return unreachable(request);
	}
}

function viewBodies(game: Game, chars: readonly CharRef[]): Response {
	const bodies: BodyView[] = [];
	for (const char of chars) {
		const found = findCharacter(game, char);
		if (found.kind === "error") {
			return found;
		}
		bodies.push(toBodyView(found.character, game));
	}
	return {
		kind: "bodies",
		clock: clock(game.world, game.settings.clock),
		tickRate: game.settings.tickRate,
		bodies,
	};
}

function recentEvents(game: Game, chars: readonly string[]): Response {
	const found = filterEvents(game, chars, 0);
	return found.kind === "events"
		? {
				...found,
				events: found.events.slice(-RECENT_COUNT),
				missed: 0,
			}
		: found;
}

function eventsAfter(
	game: Game,
	after: number,
	chars: readonly string[],
): Response {
	return filterEvents(game, chars, after);
}

function filterEvents(
	game: Game,
	chars: readonly string[],
	after: number,
): Response {
	for (const char of chars) {
		const found = findCharacter(game, char);
		if (found.kind === "error") {
			return found;
		}
	}
	const events = game.history.events.filter(
		({ seq, event }) =>
			seq > after &&
			(chars.length === 0 || chars.includes(event.char)),
	);
	return {
		kind: "events",
		events,
		last: game.history.last,
		missed: missedSince(game.history, after),
	};
}

function create(game: Game, name: string): Handled {
	const result = apply(game.world, rulesOf(game), {
		kind: "create",
		name,
	});
	if (result.kind === "error") {
		return refuse(game, result.error);
	}
	const change = commit(game, result);
	const character = change.game.world.characters.at(-1);
	return character === undefined
		? refuse(game, { kind: "bad-request" })
		: {
				...change,
				response: {
					kind: "created",
					character: toCharacterView(character),
				},
			};
}

function act(game: Game, char: CharRef, command: CharacterCommand): Handled {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return { game, fresh: [], response: found };
	}
	const { id } = found.character;
	const full: Command = { kind: "character", id, command };
	const result = apply(game.world, rulesOf(game), full);
	if (result.kind === "error") {
		return refuse(game, result.error);
	}
	const change = commit(game, result);
	const after = change.game.world.characters.find(
		(character) => character.id === id,
	);
	return {
		...change,
		response: {
			kind: "acted",
			character: toCharacterView(after ?? found.character),
			events: change.fresh,
		},
	};
}

function setSpeed(game: Game, speed: number): Handled {
	return isIntegerBetween(speed, 1, MAX_SPEED)
		? reply({ ...game, speed }, { kind: "speed", speed })
		: refuse(game, { kind: "bad-speed" });
}

function pause(game: Game): Handled {
	return game.pace.kind === "paused"
		? refuse(game, { kind: "already-paused" })
		: reply(
				{ ...game, pace: { kind: "paused" } },
				{ kind: "paused" },
			);
}

function resume(game: Game): Handled {
	return game.pace.kind === "running"
		? refuse(game, { kind: "not-paused" })
		: reply(
				{ ...game, pace: { kind: "running" } },
				{ kind: "resumed" },
			);
}

function wait(game: Game, seconds: number): Handled {
	if (!isIntegerBetween(seconds, 1, MAX_WAIT_SECONDS)) {
		return refuse(game, { kind: "bad-wait" });
	}
	const { settings } = game;
	const change = commit(
		game,
		advance(game.world, settings, seconds * settings.tickRate),
	);
	return {
		...change,
		response: {
			kind: "time",
			clock: clock(change.game.world, settings.clock),
			tickRate: settings.tickRate,
		},
	};
}

function commit(
	game: Game,
	next: { world: World; events: readonly WorldEvent[] },
): Change {
	const { history, fresh } = record(
		game.history,
		next.events,
		game.settings,
		game.items,
	);
	return { game: { ...game, world: next.world, history }, fresh };
}

function reply(game: Game, response: Response): Handled {
	return { game, fresh: [], response };
}

function refuse(game: Game, error: ServerError): Handled {
	return reply(game, { kind: "error", error });
}

type Found =
	| { kind: "ok"; character: Character }
	| { kind: "error"; error: { kind: "unknown-character"; id: string } };

function findCharacter(game: Game, char: CharRef): Found {
	const { characters } = game.world;
	const character =
		char === null
			? characters[0]
			: characters.find((entry) => entry.id === char);
	return character === undefined
		? {
				kind: "error",
				error: {
					kind: "unknown-character",
					id: char ?? "",
				},
			}
		: { kind: "ok", character };
}

function rulesOf({ items, settings }: Game): Rules {
	return { items, settings };
}

function toCharacterView(character: Character): CharacterView {
	const { id, name, activity, life } = character;
	return { id, name, activity, life };
}

function toBodyView(character: Character, game: Game): BodyView {
	const { body } = character;
	const { world, settings } = game;
	return {
		...toCharacterView(character),
		physique: physique(body),
		conditions: conditions(body),
		sleepStart: body.rhythm.start,
		gauges: currentGauges(character, world.time, settings),
		injuries: body.injuries,
	};
}
