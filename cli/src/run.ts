import { unreachable } from "@city/core";
import type { CharRef, Request, Response } from "@city/protocol";
import { clockText, eventLine } from "@city/protocol";
import type { Action, Topic } from "./action.ts";
import { parseArgs } from "./args.ts";
import type { Send } from "./client.ts";
import { readSelection, writeSelection } from "./selection.ts";
import {
	parseErrorText,
	replyErrorText,
	serverErrorText,
} from "./text/errors.ts";
import { helpLines } from "./text/help.ts";
import { thingLines } from "./text/things.ts";
import {
	bodyLines,
	characterLines,
	injuryListLines,
	itemLines,
	positionLines,
	statLines,
} from "./text/views.ts";
import type { Screen } from "./watch/screen.ts";
import { type Target, watch } from "./watch/watch.ts";

export type Context = {
	readonly port: number;
	readonly selectionPath: string;
	readonly send: Send;
	readonly screen: Screen;
	readonly printError: (line: string) => void;
};

type Outcome =
	| { kind: "ok"; lines: readonly string[] }
	| { kind: "error"; message: string };

// Returns the exit code.
export async function run(
	args: readonly string[],
	context: Context,
): Promise<number> {
	const parsed = parseArgs(args);
	const outcome =
		parsed.kind === "ok"
			? await perform(parsed.action, context)
			: failed(parseErrorText(parsed.error));
	switch (outcome.kind) {
		case "ok":
			for (const line of outcome.lines) {
				context.screen.write(`${line}\n`);
			}
			return 0;
		case "error":
			context.printError(outcome.message);
			return 1;
		default:
			return unreachable(outcome);
	}
}

async function perform(action: Action, context: Context): Promise<Outcome> {
	switch (action.kind) {
		case "help":
			return printed(helpLines(action.group));
		case "show":
			return show(action.topic, context);
		case "watch":
			return startWatch(action, context);
		case "create":
			return ask(
				{
					kind: "create",
					name: action.name,
					height: action.height,
				},
				context,
			);
		case "list-characters":
			return ask({ kind: "characters" }, context);
		case "switch":
			return select(action.id, context);
		case "act":
			return ask(
				{
					kind: "act",
					char: action.char ?? selected(context),
					command: action.command,
				},
				context,
				action.char === null,
			);
		case "interact":
		case "create-item":
			return ask(
				{
					...action,
					char: action.char ?? selected(context),
				},
				context,
				action.char === null,
			);
		case "position":
		case "things":
			return ask(
				{
					kind: action.kind,
					char: action.char ?? selected(context),
				},
				context,
				action.char === null,
			);
		case "list-injuries":
			return ask(
				{
					kind: "bodies",
					chars: [
						action.char ??
							selected(context),
					],
				},
				context,
				action.char === null,
				onlyInjuries,
			);
		case "list-items":
			return ask({ kind: "items" }, context);
		case "list-stats":
			return ask({ kind: "stats" }, context);
		case "speed":
		case "pause":
		case "resume":
		case "wait":
			return ask(action, context);
		default:
			return unreachable(action);
	}
}

function show(topic: Topic, context: Context): Promise<Outcome> {
	switch (topic.kind) {
		case "time":
			return ask({ kind: "time" }, context);
		case "body":
			return ask(
				{
					kind: "bodies",
					chars: bodyChars(topic.chars, context),
				},
				context,
				topic.chars.length === 0,
			);
		case "event":
			return ask(
				{ kind: "recent-events", chars: topic.chars },
				context,
			);
		default:
			return unreachable(topic);
	}
}

async function startWatch(
	{ topic, style }: Extract<Action, { kind: "watch" }>,
	context: Context,
): Promise<Outcome> {
	const target: Target =
		topic.kind === "body"
			? {
					kind: "body",
					chars: bodyChars(topic.chars, context),
				}
			: topic;
	const end = await watch(
		target,
		style,
		context.send,
		context.screen,
		context.port,
	);
	return end.kind === "stopped" ? printed([]) : failed(end.message);
}

async function select(id: number, context: Context): Promise<Outcome> {
	const reply = await context.send(
		{ kind: "characters" },
		context.screen.stop,
	);
	if (reply.kind !== "ok") {
		return failed(replyErrorText(reply, context.port));
	}
	const { response } = reply.envelope;
	const found =
		response.kind === "characters"
			? response.characters.find(
					(character) => character.id === id,
				)
			: undefined;
	if (found === undefined) {
		return failed(
			serverErrorText({ kind: "unknown-character", id }),
		);
	}
	const written = writeSelection(context.selectionPath, context.port, id);
	if (written.kind === "error") {
		return failed(
			`Cannot write ${context.selectionPath}: ${written.message}`,
		);
	}
	return printed([`Selected ${found.name}, ID ${id}.`]);
}

async function ask(
	request: Request,
	context: Context,
	usesSelection = false,
	toLines: ToLines = responseLines,
): Promise<Outcome> {
	const reply = await context.send(request, context.screen.stop);
	if (reply.kind !== "ok") {
		return failed(replyErrorText(reply, context.port));
	}
	const { response } = reply.envelope;
	if (response.kind === "error") {
		const gone =
			usesSelection &&
			response.error.kind === "unknown-character";
		return failed(
			gone ? GONE_TEXT : serverErrorText(response.error),
		);
	}
	return printed(toLines(response, context));
}

const GONE_TEXT =
	'The selected character no longer exists. Select another with "game char switch <id>".';

type Success = Exclude<Response, { kind: "error" }>;
type ToLines = (response: Success, context: Context) => readonly string[];

function onlyInjuries(response: Success): readonly string[] {
	return response.kind === "bodies"
		? response.bodies.flatMap(injuryListLines)
		: [];
}

function responseLines(response: Success, context: Context): readonly string[] {
	switch (response.kind) {
		case "time":
			return [clockText(response.clock)];
		case "items":
			return itemLines(response.items);
		case "stats":
			return statLines(response.stats);
		case "characters":
			return characterLines(
				response.characters,
				selected(context),
			);
		case "bodies":
			return [
				clockText(response.clock),
				...response.bodies.flatMap(bodyLines),
			];
		case "position":
			return positionLines(response);
		case "things":
			return thingLines(response);
		case "events":
			return response.events.length > 0
				? response.events.map(eventLine)
				: ["No events yet."];
		case "created":
			return [
				`Created ${response.character.name}, ID ${response.character.id}.`,
			];
		case "acted":
			return response.events.length > 0
				? response.events.map(eventLine)
				: [`${response.character.name}: no change.`];
		case "speed":
			return [`World speed set to ${response.speed}x.`];
		case "paused":
			return ["World paused."];
		case "resumed":
			return ["World resumed."];
		default:
			return unreachable(response);
	}
}

function bodyChars(
	chars: readonly number[],
	context: Context,
): readonly CharRef[] {
	return chars.length > 0 ? chars : [selected(context)];
}

function selected({ selectionPath, port }: Context): number | null {
	return readSelection(selectionPath, port);
}

function printed(lines: readonly string[]): Outcome {
	return { kind: "ok", lines };
}

function failed(message: string): Outcome {
	return { kind: "error", message };
}
