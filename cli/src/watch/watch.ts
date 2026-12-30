import { unreachable } from "@city/core";
import type { Style, Topic } from "../args.ts";
import type { Send } from "../client.ts";
import type { CharRef, Request, Response } from "../protocol.ts";
import {
	LOST_TEXT,
	missedText,
	replyErrorText,
	serverErrorText,
} from "../text/errors.ts";
import { eventLine } from "../text/events.ts";
import { clockText } from "../text/labels.ts";
import { bodyLogLine } from "../text/views.ts";
import { addSample } from "./chart.ts";
import { frameLines, MIN_WIDTH, type StatSeries } from "./frame.ts";
import { createPainter, type Screen } from "./screen.ts";

const MS_PER_SECOND = 1000;
const MAX_REDRAWS_PER_SECOND = 10;

export type Target =
	| { kind: "time" }
	| { kind: "body"; chars: readonly CharRef[] }
	| { kind: "event"; chars: readonly string[] };

export type WatchEnd =
	{ kind: "stopped" } | { kind: "failed"; message: string };
type ScreenEnd = WatchEnd | { kind: "too-small" };

type Answer<K extends Response["kind"]> =
	{ kind: "ok"; response: Extract<Response, { kind: K }> } | WatchEnd;
type Ask = <K extends Response["kind"]>(
	request: Request,
	expected: K,
) => Promise<Answer<K>>;

type ViewTarget = Extract<Target, { kind: Exclude<Topic["kind"], "event"> }>;
type View = Extract<Response, { kind: "time" | "bodies" }>;
type EventsResponse = Extract<Response, { kind: "events" }>;
type ScreenStyle = Exclude<Style, "lines">;
type Charts = ReadonlyMap<string, StatSeries>;

export async function watch(
	target: Target,
	style: Style,
	send: Send,
	screen: Screen,
	port: number,
): Promise<WatchEnd> {
	const ask = createAsk(send, screen.stop, port);
	if (target.kind === "event") {
		return watchEvents(target.chars, ask, screen);
	}
	if (style !== "lines" && screen.live) {
		const end = await watchOnScreen(target, style, ask, screen);
		if (end.kind !== "too-small") {
			return end;
		}
		screen.write(
			"Terminal is too small, switching to line output.\n",
		);
	}
	return watchLines(target, ask, screen);
}

// Remembers the session: a new one means the world restarted behind our back.
function createAsk(send: Send, stop: AbortSignal, port: number): Ask {
	let session: string | null = null;
	return async (request, expected) => {
		const reply = await send(request, stop);
		if (reply.kind === "stopped") {
			return { kind: "stopped" };
		}
		if (reply.kind !== "ok") {
			const lost =
				session !== null && reply.kind !== "timeout";
			return {
				kind: "failed",
				message: lost
					? LOST_TEXT
					: replyErrorText(reply, port),
			};
		}
		const { envelope } = reply;
		if (session !== null && envelope.session !== session) {
			return { kind: "failed", message: LOST_TEXT };
		}
		session = envelope.session;
		const { response } = envelope;
		if (response.kind === "error") {
			return {
				kind: "failed",
				message: serverErrorText(response.error),
			};
		}
		return isKind(response, expected)
			? { kind: "ok", response }
			: {
					kind: "failed",
					message: serverErrorText({
						kind: "bad-request",
					}),
				};
	};
}

async function watchEvents(
	chars: readonly string[],
	ask: Ask,
	screen: Screen,
): Promise<WatchEnd> {
	let after: number | null = null;
	const pace = createPace(screen, MS_PER_SECOND);
	while (!screen.stop.aborted) {
		const answer: Answer<"events"> = await ask(
			{ kind: "events-after", after, chars },
			"events",
		);
		if (answer.kind !== "ok") {
			return answer;
		}
		const { events, last, missed }: EventsResponse =
			answer.response;
		if (missed > 0) {
			screen.write(`${missedText(missed)}\n`);
		}
		for (const view of events) {
			screen.write(`${eventLine(view)}\n`);
		}
		after = last;
		await pace();
	}
	return { kind: "stopped" };
}

async function watchLines(
	target: ViewTarget,
	ask: Ask,
	screen: Screen,
): Promise<WatchEnd> {
	const pace = createPace(screen, MS_PER_SECOND);
	while (!screen.stop.aborted) {
		const answer = await askView(target, ask);
		if (answer.kind !== "ok") {
			return answer;
		}
		for (const line of logLines(answer.response)) {
			screen.write(`${line}\n`);
		}
		await pace();
	}
	return { kind: "stopped" };
}

async function watchOnScreen(
	target: ViewTarget,
	style: ScreenStyle,
	ask: Ask,
	screen: Screen,
): Promise<ScreenEnd> {
	const painter = createPainter(screen);
	const start = screen.now();
	let charts: Charts = new Map();
	try {
		while (!screen.stop.aborted) {
			const asked = screen.now();
			const answer = await askView(target, ask);
			if (answer.kind !== "ok") {
				return answer;
			}
			const view = answer.response;
			const second = Math.floor(
				(screen.now() - start) / MS_PER_SECOND,
			);
			charts =
				view.kind === "bodies"
					? addSamples(charts, view, second)
					: charts;
			const shown = style === "compact" ? null : charts;
			const lines = screenLines(
				view,
				shown,
				screen.columns(),
			);
			if (!fits(target, lines, screen)) {
				return { kind: "too-small" };
			}
			painter.draw(lines);
			const interval =
				MS_PER_SECOND /
				Math.min(view.tickRate, MAX_REDRAWS_PER_SECOND);
			await screen.wait(
				Math.max(0, asked + interval - screen.now()),
			);
		}
		return { kind: "stopped" };
	} finally {
		painter.close();
	}
}

function fits(
	target: ViewTarget,
	lines: readonly string[],
	screen: Screen,
): boolean {
	return (
		target.kind === "time" ||
		(screen.columns() >= MIN_WIDTH && lines.length < screen.rows())
	);
}

function askView(
	target: ViewTarget,
	ask: Ask,
): Promise<Answer<"time"> | Answer<"bodies">> {
	switch (target.kind) {
		case "time":
			return ask({ kind: "time" }, "time");
		case "body":
			return ask(
				{ kind: "bodies", chars: target.chars },
				"bodies",
			);
		default:
			return unreachable(target);
	}
}

function logLines(view: View): readonly string[] {
	switch (view.kind) {
		case "time":
			return [clockText(view.clock)];
		case "bodies":
			return view.bodies.map((body) =>
				bodyLogLine(view.clock, body),
			);
		default:
			return unreachable(view);
	}
}

function screenLines(
	view: View,
	charts: Charts | null,
	columns: number,
): readonly string[] {
	switch (view.kind) {
		case "time":
			return [clockText(view.clock)];
		case "bodies":
			return view.bodies.flatMap((body) =>
				frameLines(
					view.clock,
					body,
					charts && (charts.get(body.id) ?? {}),
					columns,
				),
			);
		default:
			return unreachable(view);
	}
}

function addSamples(
	charts: Charts,
	view: Extract<View, { kind: "bodies" }>,
	second: number,
): Charts {
	return new Map(
		view.bodies.map((body) => {
			const before = charts.get(body.id) ?? {};
			const after = body.gauges.map(({ stat, parts }) => [
				stat,
				addSample(before[stat], second, parts),
			]);
			return [
				body.id,
				Object.fromEntries(after) as StatSeries,
			];
		}),
	);
}

// Waits for the next whole interval since the start,
// so slow answers do not add up.
function createPace(screen: Screen, interval: number): () => Promise<void> {
	let next = screen.now();
	return async () => {
		next = Math.max(next + interval, screen.now());
		while (screen.now() < next && !screen.stop.aborted) {
			await screen.wait(next - screen.now());
		}
	};
}

function isKind<K extends Response["kind"]>(
	response: Response,
	kind: K,
): response is Extract<Response, { kind: K }> {
	return response.kind === kind;
}
