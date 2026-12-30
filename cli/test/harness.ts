import { createSend, type Send } from "../src/client.ts";
import { run } from "../src/run.ts";
import type { Screen } from "../src/watch/screen.ts";

const MS_PER_SECOND = 1000;

export type Output = {
	readonly code: number;
	readonly out: string;
	readonly err: string;
};

export type WatchOptions = {
	readonly seconds?: number;
	readonly columns?: number | ((second: number) => number);
	readonly live?: boolean;
	readonly at?: Readonly<Record<number, () => Promise<unknown>>>;
	readonly send?: Send;
};

export async function runCli(
	args: readonly string[],
	port: number,
	selectionPath: string,
	elapse: (ms: number) => void,
	options: WatchOptions = {},
): Promise<Output> {
	const never = () => new AbortController().signal;
	const { send = createSend(port, never) } = options;
	let out = "";
	let err = "";
	const write = (text: string) => {
		out += text;
	};
	const printError = (line: string) => {
		err += `${line}\n`;
	};
	const screen = createFakeScreen(write, elapse, options);
	const context = { port, selectionPath, send, screen, printError };
	const code = await run(args, context);
	return { code, out, err };
}

// Owns time: every wait moves the clock and the world, nothing really sleeps.
function createFakeScreen(
	write: Screen["write"],
	elapse: (ms: number) => void,
	{ seconds = 1, columns = 120, live = true, at = {} }: WatchOptions,
): Screen {
	let time = 0;
	const stopper = new AbortController();
	const second = () => Math.floor(time / MS_PER_SECOND);
	const pending = new Map(Object.entries(at));
	const runDue = async () => {
		const due = [...pending].filter(
			([key]) => Number(key) <= second(),
		);
		for (const [key, work] of due) {
			pending.delete(key);
			await work();
		}
	};
	return {
		write,
		columns: () =>
			typeof columns === "number"
				? columns
				: columns(second()),
		rows: () => 40,
		live,
		now: () => time,
		wait: async (ms) => {
			time += ms;
			elapse(ms);
			await runDue();
			if (time >= seconds * MS_PER_SECOND) {
				stopper.abort();
			}
		},
		stop: stopper.signal,
	};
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
