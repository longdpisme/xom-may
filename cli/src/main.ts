#!/usr/bin/env node
import { homedir } from "node:os";
import { join } from "node:path";
import { createSend } from "./client.ts";
import { parsePort } from "./protocol.ts";
import { run } from "./run.ts";
import { BAD_PORT_TEXT } from "./text/errors.ts";
import type { Screen } from "./watch/screen.ts";

const TIMEOUT_MS = 60_000;
const { env, stdout } = process;

function openScreen(): Screen {
	const stopper = new AbortController();
	process.once("SIGINT", () => stopper.abort());
	process.once("SIGTERM", () => stopper.abort());
	// A closed pipe, like "| head", is a normal way to stop.
	stdout.on("error", () => process.exit(0));
	const live = stdout.isTTY === true;
	return {
		write: (text) => stdout.write(text),
		columns: () => stdout.columns,
		rows: () => stdout.rows,
		live,
		color: live && !env.NO_COLOR,
		now: () => performance.now(),
		wait: (ms) => waitFor(ms, stopper.signal),
		stop: stopper.signal,
	};
}

function waitFor(ms: number, stop: AbortSignal): Promise<void> {
	if (stop.aborted) {
		return Promise.resolve();
	}
	return new Promise((resolve) => {
		const finish = () => {
			clearTimeout(timer);
			stdout.off("resize", finish);
			stop.removeEventListener("abort", finish);
			resolve();
		};
		const timer = setTimeout(finish, ms);
		stdout.on("resize", finish);
		stop.addEventListener("abort", finish);
	});
}

const port = parsePort(env.PORT);
if (port === null) {
	console.error(BAD_PORT_TEXT);
	process.exitCode = 1;
} else {
	process.exitCode = await run(process.argv.slice(2), {
		port,
		selectionPath: env.GAME_CONFIG || join(homedir(), ".game-cli.json"),
		send: createSend(port, () => AbortSignal.timeout(TIMEOUT_MS)),
		screen: openScreen(),
		printError: (line) => console.error(line),
	});
}
