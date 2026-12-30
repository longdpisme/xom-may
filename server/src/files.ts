import {
	appendFileSync,
	existsSync,
	readFileSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import {
	type ConfigError,
	createWorld,
	decode,
	encode,
	type Item,
	parseItems,
	parseSettings,
	type Settings,
	type World,
} from "@city/core";
import { type EventView, timeText } from "@city/protocol";
import { parse } from "smol-toml";
import { configErrorText } from "./text.ts";

export type Loaded<T> =
	{ kind: "ok"; value: T } | { kind: "error"; message: string };

export function loadSettings(path: string): Loaded<Settings> {
	return loadConfig(path, parseSettings);
}

export function loadItems(path: string): Loaded<readonly Item[]> {
	return loadConfig(path, parseItems);
}

type Check<T> = (
	data: unknown,
) => { kind: "ok"; value: T } | { kind: "error"; error: ConfigError };

function loadConfig<T>(path: string, check: Check<T>): Loaded<T> {
	const toml = attempt(() => parse(readFileSync(path, "utf8")));
	if (toml.kind === "error") {
		return {
			kind: "error",
			message: `Cannot read ${path}: ${toml.message}`,
		};
	}
	const result = check(toml.value);
	return result.kind === "ok"
		? result
		: {
				kind: "error",
				message: `${path}: ${configErrorText(result.error)}`,
			};
}

export function loadWorld(path: string): Loaded<World> {
	if (!existsSync(path)) {
		return { kind: "ok", value: createWorld() };
	}
	const text = attempt(() => readFileSync(path, "utf8"));
	if (text.kind === "error") {
		return {
			kind: "error",
			message: `Cannot read save file ${path}: ${text.message}`,
		};
	}
	const result = decode(text.value);
	return result.kind === "ok"
		? { kind: "ok", value: result.world }
		: {
				kind: "error",
				message: `Save file ${path} is corrupted at: ${result.where}`,
			};
}

// Rename is atomic: a crash halfway leaves the old save whole.
export function saveWorld(path: string, world: World): Loaded<null> {
	return attempt(() => {
		const draft = `${path}.tmp`;
		writeFileSync(draft, encode(world));
		renameSync(draft, path);
		return null;
	});
}

export function appendEvents(
	path: string,
	events: readonly EventView[],
	at: Date,
): Loaded<null> {
	const lines = events.map(
		(view) => `${JSON.stringify(logEntry(view, at))}\n`,
	);
	return attempt(() => {
		appendFileSync(path, lines.join(""));
		return null;
	});
}

function logEntry({ clock, event }: EventView, at: Date): object {
	return {
		at: at.toISOString(),
		day: clock.day,
		time: timeText(clock),
		char: event.char,
		...event.body,
	};
}

function attempt<T>(work: () => T): Loaded<T> {
	try {
		return { kind: "ok", value: work() };
	} catch (error) {
		return {
			kind: "error",
			message:
				error instanceof Error
					? error.message
					: String(error),
		};
	}
}
