import { clock } from "@city/core";
import { clockText } from "@city/protocol";
import { openGame, type RunOptions, run } from "./game/index.ts";
import { close, listen, parseRequest, serve } from "./http/index.ts";
import {
	type DataPaths,
	eventFile,
	loadInteractions,
	loadItems,
	loadRatings,
	loadSettings,
	loadStats,
	openSave,
} from "./storage/index.ts";

export type Paths = DataPaths & {
	readonly settings: string;
	readonly save: string;
	readonly events: string;
};

export type StartOptions = Omit<RunOptions, "store" | "log"> & {
	readonly port: number;
	readonly paths: Paths;
};

const NO_RANGE_CHECK =
	"Warning: checks.range is false, anyone can reach anything from anywhere.";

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
	const stats = loadStats(paths.stats);
	if (stats.kind === "error") {
		return stats;
	}
	const ratings = loadRatings(paths.ratings);
	if (ratings.kind === "error") {
		return ratings;
	}
	const interactions = loadInteractions(paths.interactions);
	if (interactions.kind === "error") {
		return interactions;
	}
	// Port first, save second: a second world on the same port
	// must not touch the save.
	const listening = await listen(options.port);
	if (listening.kind === "busy") {
		return { kind: "error", message: busyText(options.port) };
	}
	const { server, port } = listening;
	const save = openSave(paths.save, {
		items: items.value,
		stats: stats.value,
		ratings: ratings.value,
		interactions: interactions.value,
	});
	if (save.kind === "error") {
		await close(server);
		return save;
	}
	const { world, store } = save.value;
	const rules = { ...save.value, settings: settings.value };
	print(`World running on port ${port}. Press Ctrl+C to stop.`);
	print(clockText(clock(world, settings.value.clock)));
	if (!settings.value.checks.range) {
		print(NO_RANGE_CHECK);
	}
	const game = run(openGame(rules, world), {
		store,
		log: eventFile(paths.events),
		print,
		now,
		every,
	});
	serve(server, port, (text) =>
		JSON.stringify(game.answer(parseRequest(text))),
	);
	const shutDown = async () => {
		game.stopBeats();
		await close(server);
		game.save();
		save.value.close();
	};
	// Ctrl+C twice must not save to a closed file.
	let stopped: Promise<void> | null = null;
	const stop = () => {
		stopped ??= shutDown();
		return stopped;
	};
	return { kind: "ok", running: { port, stop } };
}

function busyText(port: number): string {
	return `Port ${port} is already in use, possibly by another world. Stop it, or change PORT, SAVE and EVENTS.`;
}
