import { clock } from "@city/core";
import { clockText } from "@city/protocol";
import { openGame, type RunOptions, run } from "./game/index.ts";
import { close, listen, parseRequest, serve } from "./http/index.ts";
import {
	eventFile,
	loadItems,
	loadSettings,
	saveFile,
} from "./storage/index.ts";

export type Paths = {
	readonly settings: string;
	readonly items: string;
	readonly save: string;
	readonly events: string;
};

export type StartOptions = Omit<RunOptions, "store" | "log"> & {
	readonly port: number;
	readonly paths: Paths;
};

export type Running = {
	readonly port: number;
	readonly stop: () => Promise<void>;
};
export type StartResult =
	{ kind: "ok"; running: Running } | { kind: "error"; message: string };

export async function start(options: StartOptions): Promise<StartResult> {
	const { paths, print, now, every } = options;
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
	const listening = await listen(options.port);
	if (listening.kind === "busy") {
		return { kind: "error", message: busyText(options.port) };
	}
	const { server, port } = listening;
	const store = saveFile(paths.save);
	const world = store.load();
	if (world.kind === "error") {
		await close(server);
		return world;
	}
	print(`World running on port ${port}. Press Ctrl+C to stop.`);
	print(clockText(clock(world.value, settings.value.clock)));
	const game = run(openGame(settings.value, items.value, world.value), {
		store,
		log: eventFile(paths.events),
		print,
		now,
		every,
	});
	serve(server, port, (text) =>
		JSON.stringify(game.answer(parseRequest(text))),
	);
	const stop = async () => {
		game.stopBeats();
		await close(server);
		game.save();
	};
	return { kind: "ok", running: { port, stop } };
}

function busyText(port: number): string {
	return `Port ${port} is already in use, possibly by another world. Stop it, or change PORT, SAVE and EVENTS.`;
}
