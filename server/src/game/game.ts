import {
	advance,
	apply,
	bmiOf,
	type Character,
	type Command,
	carriedWeight,
	carryLimit,
	clock,
	conditions,
	consumableOf,
	currentGauges,
	currentLoad,
	DEFAULT_HEIGHT,
	faintOf,
	fatPercentOf,
	isIntegerBetween,
	kilograms,
	MAX_SPEED,
	peopleAround,
	physique,
	type Rules,
	ratingsOf,
	thingsAround,
	unreachable,
	viewEffects,
	type World,
	type WorldEvent,
	weightOf,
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
	readonly rules: Rules;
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

export function openGame(rules: Rules, world: World): Change {
	const game: Game = {
		rules,
		world,
		speed: rules.settings.speed,
		pace: { kind: "running" },
		history: emptyHistory(),
	};
	if (world.characters.length > 0) {
		return { game, fresh: [] };
	}
	const result = apply(world, rules, {
		kind: "create",
		name: rules.settings.mainCharacter,
		height: DEFAULT_HEIGHT,
	});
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
				advance(game.world, game.rules, game.speed),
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
				clock: clock(
					game.world,
					game.rules.settings.clock,
				),
				tickRate: game.rules.settings.tickRate,
			});
		case "items":
			return reply(game, {
				kind: "items",
				items: game.rules.items.map((item) => ({
					...item,
					effects: viewEffects(
						consumableOf(item)?.effects ??
							[],
						game.rules.stats,
					),
				})),
			});
		case "stats":
			return reply(game, {
				kind: "stats",
				stats: Object.values(game.rules.stats),
			});
		case "characters":
			return reply(game, {
				kind: "characters",
				characters: game.world.characters.map(
					(character) =>
						toCharacterView(
							character,
							game.rules,
						),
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
			return create(game, request);
		case "act":
			return act(game, request.char, (id) => ({
				kind: "character",
				id,
				command: request.command,
			}));
		case "interact":
			return act(game, request.char, (id) => ({
				kind: "interact",
				id,
				interaction: request.interaction,
			}));
		case "create-item":
			return act(game, request.char, (id) => ({
				kind: "create-item",
				id,
				item: request.item,
			}));
		case "things":
			return reply(game, viewThings(game, request.char));
		case "position":
			return reply(game, viewPosition(game, request.char));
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
		clock: clock(game.world, game.rules.settings.clock),
		tickRate: game.rules.settings.tickRate,
		bodies,
	};
}

function viewPosition(game: Game, char: CharRef): Response {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return found;
	}
	const { character } = found;
	return {
		kind: "position",
		character: toCharacterView(character, game.rules),
		position: character.position,
		people: peopleAround(
			game.world,
			character,
			game.rules.interactions,
		),
	};
}

function viewThings(game: Game, char: CharRef): Response {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return found;
	}
	const { character } = found;
	const { world, rules } = game;
	return {
		kind: "things",
		character: toCharacterView(character, rules),
		...carrying(character, game),
		...thingsAround(world, character, rules.items),
	};
}

function carrying(character: Character, { world, rules }: Game) {
	return {
		carried: kilograms(carriedWeight(world, rules, character)),
		carryLimit: carryLimit(character, rules),
	};
}

function recentEvents(game: Game, chars: readonly number[]): Response {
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
	chars: readonly number[],
): Response {
	return filterEvents(game, chars, after);
}

function filterEvents(
	game: Game,
	chars: readonly number[],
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

function create(
	game: Game,
	{ name, height }: Extract<Request, { kind: "create" }>,
): Handled {
	const result = apply(game.world, game.rules, {
		kind: "create",
		name,
		height,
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
					character: toCharacterView(
						character,
						game.rules,
					),
				},
			};
}

function act(
	game: Game,
	char: CharRef,
	commandFor: (id: number) => Command,
): Handled {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return { game, fresh: [], response: found };
	}
	const { id } = found.character;
	const result = apply(game.world, game.rules, commandFor(id));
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
			character: toCharacterView(
				after ?? found.character,
				game.rules,
			),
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
	const { settings } = game.rules;
	const change = commit(
		game,
		advance(game.world, game.rules, seconds * settings.tickRate),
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
		next.world,
		game.rules,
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
	| { kind: "error"; error: { kind: "unknown-character"; id: number } };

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
					id: char ?? 0,
				},
			}
		: { kind: "ok", character };
}

function toCharacterView(
	character: Character,
	{ stats }: Rules,
): CharacterView {
	const { id, name, activity, life, body } = character;
	const faint = life.kind === "dead" ? null : faintOf(body, stats);
	return { id, name, activity, life, faint };
}

function toBodyView(character: Character, game: Game): BodyView {
	const { body } = character;
	const { world, rules } = game;
	return {
		...toCharacterView(character, game.rules),
		physique: physique(body, rules.stats),
		conditions: conditions(body, rules.stats),
		height: character.height,
		weight: weightOf(body, character.height),
		fatPercent: fatPercentOf(body, character.height),
		bmi: bmiOf(body, character.height),
		...carrying(character, game),
		ratings: ratingsOf(
			body,
			character.height,
			currentLoad(world, rules, character),
			rules.stats,
			rules.ratings,
		),
		sleepStart: body.rhythm.start,
		gauges: currentGauges(world, rules, character),
		injuries: body.injuries,
	};
}
