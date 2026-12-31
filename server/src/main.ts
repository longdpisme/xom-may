import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { unreachable } from "@city/core";
import { BAD_PORT_TEXT, parsePort } from "@city/protocol";
import { type StartResult, start } from "./start.ts";

const root = (path: string) =>
	fileURLToPath(new URL(`../../${path}`, import.meta.url));
// Short, so an error reads "data/items.csv line 3".
const data = (name: string) => relative(process.cwd(), root(`data/${name}`));
const { PORT, SAVE, EVENTS } = process.env;

async function open(): Promise<StartResult> {
	const port = parsePort(PORT);
	if (port === null) {
		return { kind: "error", message: BAD_PORT_TEXT };
	}
	return start({
		port,
		paths: {
			settings: data("settings.toml"),
			items: {
				items: data("items.csv"),
				consumables: data("consumables.csv"),
				item_effects: data("item_effects.csv"),
			},
			stats: {
				stats: data("stats.csv"),
				thresholds: data("thresholds.csv"),
			},
			ratings: { ratings: data("ratings.csv") },
			space: {
				places: data("places.csv"),
				doors: data("doors.csv"),
				gaits: data("gaits.csv"),
				actions: data("actions.csv"),
			},
			save: SAVE || root("city.db"),
			events: EVENTS || root("data/events.log"),
		},
		print: (line) => console.log(line),
		now: () => new Date(),
		every: (ms, work) => {
			const timer = setInterval(work, ms);
			return () => clearInterval(timer);
		},
	});
}

const result = await open();
switch (result.kind) {
	case "error":
		console.error(result.message);
		process.exitCode = 1;
		break;
	case "ok": {
		const quit = async () => {
			await result.running.stop();
			process.exit(0);
		};
		process.once("SIGINT", quit);
		process.once("SIGTERM", quit);
		break;
	}
	default:
		unreachable(result);
}
