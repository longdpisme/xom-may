import { appendFileSync } from "node:fs";
import { type EventView, timeText } from "@city/protocol";
import type { EventLog, Outcome } from "../game/index.ts";
import { attempt } from "./attempt.ts";

export function eventFile(path: string): EventLog {
	return { append: (events, at) => appendEvents(path, events, at) };
}

function appendEvents(
	path: string,
	events: readonly EventView[],
	at: Date,
): Outcome<null> {
	const lines = events.map(
		(view) => `${JSON.stringify(logEntry(view, at))}\n`,
	);
	const written = attempt(() => {
		appendFileSync(path, lines.join(""));
		return null;
	});
	return written.kind === "ok"
		? written
		: {
				kind: "error",
				message: `cannot write ${path}: ${written.message}`,
			};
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
