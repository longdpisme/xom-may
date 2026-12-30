import { fileURLToPath } from "node:url";
import { unreachable } from "@city/core";
import { BAD_PORT_TEXT, parsePort } from "@city/protocol";
import { type StartResult, start } from "./start.ts";

const root = (path: string) =>
	fileURLToPath(new URL(`../../${path}`, import.meta.url));
const { PORT, SAVE, EVENTS } = process.env;

async function open(): Promise<StartResult> {
	const port = parsePort(PORT);
	if (port === null) {
		return { kind: "error", message: BAD_PORT_TEXT };
	}
	return start({
		port,
		paths: {
			settings: root("data/settings.toml"),
			items: root("data/items.toml"),
			save: SAVE || root("city.save.json"),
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
