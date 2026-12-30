import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { clock } from "@city/core";
import {
	clockText,
	type Envelope,
	type EventView,
	eventLine,
	type Response,
} from "@city/protocol";
import {
	appendEvents,
	loadItems,
	loadSettings,
	loadWorld,
	saveWorld,
} from "./files.ts";
import { beat, type Change, type Game, handle, openGame } from "./game.ts";
import { listen, serve } from "./http.ts";
import { parseRequest } from "./request.ts";

export type Paths = {
	readonly settings: string;
	readonly items: string;
	readonly save: string;
	readonly events: string;
};

export type StartOptions = {
	readonly port: number;
	readonly paths: Paths;
	readonly print: (line: string) => void;
	readonly now: () => Date;
	// Calls back every `ms` until the returned function is called.
	// Tests beat by hand.
	readonly every: (ms: number, work: () => void) => () => void;
};

export type Running = {
	readonly port: number;
	readonly stop: () => Promise<void>;
};
export type StartResult =
	{ kind: "ok"; running: Running } | { kind: "error"; message: string };

const MS_PER_SECOND = 1000;

export async function start(options: StartOptions): Promise<StartResult> {
	const { paths, port, print } = options;
	const settings = loadSettings(paths.settings);
	if (settings.kind === "error") {
		return settings;
	}
	const items = loadItems(paths.items);
	if (items.kind === "error") {
		return items;
	}
	// Port first, save second: a second world on the same port
	// must not touch the save.
	const listening = await listen(port);
	if (listening.kind === "busy") {
		return { kind: "error", message: busyText(port) };
	}
	const world = loadWorld(paths.save);
	if (world.kind === "error") {
		await close(listening.server);
		return world;
	}
	print(`World running on port ${listening.port}. Press Ctrl+C to stop.`);
	print(clockText(clock(world.value, settings.value.clock)));
	const opened = openGame(settings.value, items.value, world.value);
	return { kind: "ok", running: run(listening, opened, options) };
}

function run(
	{ server, port }: { server: Server; port: number },
	opened: Change,
	options: StartOptions,
): Running {
	const session = randomUUID();
	const { tickRate } = opened.game.settings;
	let game = opened.game;
	let beats = 0;

	const answer = (text: string): string => {
		const { response, ...change } = respond(game, text);
		const changed = change.game.world !== game.world;
		game = change.game;
		announce(change.fresh, options);
		if (changed) {
			save(game, options);
		}
		const envelope: Envelope = { session, response };
		return JSON.stringify(envelope);
	};
	const onBeat = () => {
		const change = beat(game);
		game = change.game;
		announce(change.fresh, options);
		beats += 1;
		if (beats % tickRate === 0) {
			save(game, options);
		}
	};

	announce(opened.fresh, options);
	save(game, options);
	serve(server, port, answer);
	const stopBeats = options.every(MS_PER_SECOND / tickRate, onBeat);
	const stop = async () => {
		stopBeats();
		await close(server);
		save(game, options);
	};
	return { port, stop };
}

function save(game: Game, { paths, print }: StartOptions): void {
	const saved = saveWorld(paths.save, game.world);
	if (saved.kind === "error") {
		print(`Warning: cannot save ${paths.save}: ${saved.message}`);
	}
}

function announce(
	fresh: readonly EventView[],
	{ paths, print, now }: StartOptions,
): void {
	if (fresh.length === 0) {
		return;
	}
	for (const view of fresh) {
		print(eventLine(view));
	}
	const logged = appendEvents(paths.events, fresh, now());
	if (logged.kind === "error") {
		print(
			`Warning: cannot write ${paths.events}: ${logged.message}`,
		);
	}
}

function respond(game: Game, text: string): Change & { response: Response } {
	const request = parseRequest(text);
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

function busyText(port: number): string {
	return `Port ${port} is already in use, possibly by another world. Stop it, or change PORT, SAVE and EVENTS.`;
}

async function close(server: Server): Promise<void> {
	return new Promise((resolve) => {
		server.close(() => resolve());
		server.closeAllConnections();
	});
}
