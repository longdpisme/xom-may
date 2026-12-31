import {
	copyFileSync,
	mkdtempSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { expect, onTestFinished } from "vitest";
import { type Output, runCli, type WatchOptions } from "../cli/test/harness.ts";
import { type Paths, type StartResult, start } from "../server/src/index.ts";

const DATA = fileURLToPath(new URL("../data", import.meta.url));
export const SETTINGS = `main_character = "Na"
tick_rate = 1
speed = 1
[clock]
day_length = 48
start_time = "06:00"
day_start = "06:00"
night_start = "18:00"
`;
const MS_PER_SECOND = 1000;

export type Folder = Paths & {
	readonly dir: string;
	readonly selection: string;
};

export function makeFolder(settings = SETTINGS) {
	const dir = mkdtempSync(join(tmpdir(), "city-"));
	const folder: Folder = {
		dir,
		settings: join(dir, "settings.toml"),
		items: {
			items: join(dir, "items.csv"),
			consumables: join(dir, "consumables.csv"),
			item_effects: join(dir, "item_effects.csv"),
			containers: join(dir, "containers.csv"),
		},
		stats: {
			stats: join(dir, "stats.csv"),
			thresholds: join(dir, "thresholds.csv"),
		},
		ratings: { ratings: join(dir, "ratings.csv") },
		interactions: {
			interactions: join(dir, "interactions.csv"),
		},
		save: join(dir, "city.db"),
		events: join(dir, "events.log"),
		selection: join(dir, "game-cli.json"),
	};
	writeFileSync(folder.settings, settings);
	copyFileSync(`${DATA}/items/items.csv`, folder.items.items);
	copyFileSync(`${DATA}/items/consumables.csv`, folder.items.consumables);
	copyFileSync(
		`${DATA}/items/item_effects.csv`,
		folder.items.item_effects,
	);
	copyFileSync(`${DATA}/items/containers.csv`, folder.items.containers);
	copyFileSync(`${DATA}/stats/ratings.csv`, folder.ratings.ratings);
	copyFileSync(
		`${DATA}/interactions/interactions.csv`,
		folder.interactions.interactions,
	);
	copyFileSync(`${DATA}/stats/stats.csv`, folder.stats.stats);
	copyFileSync(`${DATA}/stats/thresholds.csv`, folder.stats.thresholds);
	return folder;
}

export function editFile(path: string, from: string, to: string): void {
	const text = readFileSync(path, "utf8");
	expect(text).toContain(from);
	writeFileSync(path, text.replace(from, to));
}

export type Tables = Readonly<Record<string, readonly unknown[]>>;

const TABLES = [
	"items",
	"consumables",
	"item_effects",
	"containers",
	"things",
	"ratings",
	"interactions",
	"meal_effects",
	"stats",
	"thresholds",
	"world",
	"characters",
	"character_stats",
	"injuries",
	"meals",
];

// Every row of every table, read the way any SQLite tool would.
export function readTables(path: string): Tables {
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		return Object.fromEntries(
			TABLES.map((name) => [
				name,
				db.prepare(`SELECT * FROM ${name}`).all(),
			]),
		);
	} finally {
		db.close();
	}
}

export type City = {
	readonly port: number;
	readonly folder: Folder;
	readonly terminal: readonly string[];
	readonly seconds: (count: number) => void;
	readonly elapse: (ms: number) => void;
	readonly stop: () => Promise<void>;
	readonly game: (...args: string[]) => Promise<Output>;
	// Makes one first.
	readonly eat: (item: string, ...options: string[]) => Promise<Output>;
	readonly watch: (
		args: readonly string[],
		options?: WatchOptions,
	) => Promise<Output>;
};

export async function tryStart(folder: Folder, port = 0): Promise<StartResult> {
	return start({
		port,
		paths: folder,
		print: () => {},
		now: () => new Date(0),
		every: () => () => {},
	});
}

export async function openCity(folder = makeFolder()): Promise<City> {
	const terminal: string[] = [];
	let beat = () => {};
	let interval = MS_PER_SECOND;
	let owed = 0;
	const result = await start({
		port: 0,
		paths: folder,
		print: (line) => terminal.push(line),
		now: () => new Date(0),
		every: (ms, work) => {
			beat = work;
			interval = ms;
			return () => {};
		},
	});
	if (result.kind === "error") {
		throw new Error(result.message);
	}
	const { port, stop } = result.running;
	onTestFinished(stop);
	const elapse = (ms: number) => {
		for (owed += ms; owed >= interval; owed -= interval) {
			beat();
		}
	};
	const watch = (args: readonly string[], options: WatchOptions = {}) =>
		runCli(args, port, folder.selection, elapse, options);
	const game = (...args: string[]) => watch(args, { live: false });
	return {
		port,
		folder,
		terminal,
		elapse,
		seconds: (count) => elapse(count * MS_PER_SECOND),
		stop,
		watch,
		game,
		eat: async (item, ...options) => {
			await game("item", "create", item, ...options);
			return game("char", "use", item, ...options);
		},
	};
}
