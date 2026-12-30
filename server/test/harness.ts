import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { onTestFinished } from "vitest";
import { createSend, type Send } from "../../cli/src/client.ts";
import { run } from "../../cli/src/run.ts";
import type { Screen } from "../../cli/src/watch/screen.ts";
import { type Paths, type StartResult, start } from "../src/index.ts";

export const DATA = fileURLToPath(new URL("../../data", import.meta.url));
export const SETTINGS = `mainCharacter = "Na"
tickRate = 1
speed = 1
[clock]
dayMinutes = 48
startTime = "06:00"
dayStart = "06:00"
nightStart = "18:00"
`;
const MS_PER_SECOND = 1000;

export type Folder = Paths & { readonly dir: string; readonly selection: string };

export function makeFolder(
	settings = SETTINGS,
	items = readFileSync(`${DATA}/items.toml`, "utf8"),
) {
	const dir = mkdtempSync(join(tmpdir(), "city-"));
	const folder: Folder = {
		dir,
		settings: join(dir, "settings.toml"),
		items: join(dir, "items.toml"),
		save: join(dir, "city.save.json"),
		events: join(dir, "events.log"),
		selection: join(dir, "game-cli.json"),
	};
	writeFileSync(folder.settings, settings);
	writeFileSync(folder.items, items);
	return folder;
}

export type City = {
	readonly port: number;
	readonly folder: Folder;
	readonly terminal: readonly string[];
	readonly seconds: (count: number) => void;
	readonly elapse: (ms: number) => void;
	readonly stop: () => Promise<void>;
	readonly game: (...args: string[]) => Promise<Output>;
	readonly watch: (args: readonly string[], options?: WatchOptions) => Promise<Output>;
};

export type Output = { readonly code: number; readonly out: string; readonly err: string };

export type WatchOptions = {
	readonly seconds?: number;
	readonly columns?: number | ((second: number) => number);
	readonly live?: boolean;
	readonly color?: boolean;
	readonly at?: Readonly<Record<number, () => Promise<unknown>>>;
	readonly send?: Send;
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
	return {
		port,
		folder,
		terminal,
		elapse,
		seconds: (count) => elapse(count * MS_PER_SECOND),
		stop,
		watch,
		game: (...args) => watch(args, { live: false }),
	};
}

// The fake screen owns time: every wait moves the clock and the world, nothing really sleeps.
export async function runCli(
	args: readonly string[],
	port: number,
	selectionPath: string,
	elapse: (ms: number) => void,
	{
		seconds = 1,
		columns = 120,
		live = true,
		color = false,
		at = {},
		send,
	}: WatchOptions = {},
): Promise<Output> {
	let out = "";
	let err = "";
	let time = 0;
	const stopper = new AbortController();
	const pending = new Map(Object.entries(at).map(([second, work]) => [Number(second), work]));
	const second = () => Math.floor(time / MS_PER_SECOND);
	const screen: Screen = {
		write: (text) => {
			out += text;
		},
		columns: () => (typeof columns === "number" ? columns : columns(second())),
		rows: () => 40,
		live,
		color,
		now: () => time,
		wait: async (ms) => {
			time += ms;
			elapse(ms);
			for (const [due, work] of pending) {
				if (due <= second()) {
					pending.delete(due);
					await work();
				}
			}
			if (time >= seconds * MS_PER_SECOND) {
				stopper.abort();
			}
		},
		stop: stopper.signal,
	};
	const code = await run(args, {
		port,
		selectionPath,
		send: send ?? createSend(port, () => new AbortController().signal),
		screen,
		printError: (line) => {
			err += `${line}\n`;
		},
	});
	return { code, out, err };
}

// What is left on a real screen after the control codes ran.
export function lastFrame(out: string): readonly string[] {
	const [frame = ""] = out.split(/\x1b\[\d+A\r/).slice(-1);
	return frame
		.replace(/\x1b\[\??[\d;]*[A-Za-z]/g, "")
		.split("\n")
		.filter((line) => line !== "");
}

export function lines(output: Output): readonly string[] {
	return output.out.split("\n").filter((line) => line !== "");
}
