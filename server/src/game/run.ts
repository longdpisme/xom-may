import { randomUUID } from "node:crypto";
import {
	type Envelope,
	type EventView,
	eventLine,
	type Request,
	type Response,
} from "@city/protocol";
import { beat, type Change, handle } from "./game.ts";
import type { EventLog, WorldStore } from "./ports.ts";
import type { Game } from "./state.ts";

export type RunOptions = {
	readonly store: WorldStore;
	readonly log: EventLog;
	readonly print: (line: string) => void;
	readonly now: () => Date;
	// Calls back every `ms` until the returned function is called.
	// Tests beat by hand.
	readonly every: (ms: number, work: () => void) => () => void;
};

export type RunningGame = {
	// null: a request that could not be read.
	readonly answer: (request: Request | null) => Envelope;
	readonly stopBeats: () => void;
	readonly save: () => void;
};

const MS_PER_SECOND = 1000;

export function run(opened: Change, options: RunOptions): RunningGame {
	const session = randomUUID();
	const { tickRate } = opened.game.rules.settings;
	let game = opened.game;
	let beats = 0;

	const save = () => saveGame(game, options);
	const answer = (request: Request | null): Envelope => {
		const { response, ...change } = respond(game, request);
		const changed = change.game.world !== game.world;
		game = change.game;
		announce(change.fresh, options);
		if (changed) {
			save();
		}
		return { session, response };
	};
	const onBeat = () => {
		const change = beat(game);
		game = change.game;
		announce(change.fresh, options);
		beats += 1;
		if (beats % tickRate === 0) {
			save();
		}
	};

	announce(opened.fresh, options);
	save();
	const stopBeats = options.every(MS_PER_SECOND / tickRate, onBeat);
	return { answer, stopBeats, save };
}

function saveGame({ world }: Game, { store, print }: RunOptions): void {
	const saved = store.save(world);
	if (saved.kind === "error") {
		print(`Warning: ${saved.message}`);
	}
}

function announce(
	fresh: readonly EventView[],
	{ log, print, now }: RunOptions,
): void {
	if (fresh.length === 0) {
		return;
	}
	for (const view of fresh) {
		print(eventLine(view));
	}
	const logged = log.append(fresh, now());
	if (logged.kind === "error") {
		print(`Warning: ${logged.message}`);
	}
}

function respond(
	game: Game,
	request: Request | null,
): Change & { response: Response } {
	return request === null
		? {
				game,
				fresh: [],
				response: {
					kind: "error",
					error: { kind: "bad-request" },
				},
			}
		: handle(game, request);
}
