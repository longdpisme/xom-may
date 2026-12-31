import { BODY_PARTS, STAT_CODES, unreachable } from "@city/core";
import { lengthText, type ServerError } from "@city/protocol";
import type { ParseError } from "../args.ts";
import type { Reply } from "../client.ts";
import { kgText } from "./views.ts";

const MM_PER_CM = 10;

export const LOST_TEXT =
	"Connection lost: the world stopped or restarted. Run the command again to keep watching.";

export function missedText(count: number): string {
	const events = count === 1 ? "event" : "events";
	return `Missed ${count} ${events}. See the event log file for all of them.`;
}

export function serverErrorText(error: ServerError): string {
	switch (error.kind) {
		case "bad-name":
			return "Name must be 2 to 16 characters: letters, digits and single spaces between words.";
		case "bad-height":
			return `Height must be an integer from ${error.min} to ${error.max}cm.`;
		case "duplicate-name":
			return `A character named ${error.name} already exists.`;
		case "too-many-characters":
			return `The world is full: at most ${error.max} characters.`;
		case "unknown-character":
			return `Character not found: ${error.id}. Run "game char list" to see all characters.`;
		case "unknown-item":
			return `Item not found: ${error.code}. Run "game item list" to see all items.`;
		case "out-of-reach":
			return `${error.item} is not within reach. Run "game char items" to see what is.`;
		case "too-many-items":
			return `The world is full: at most ${error.max} real items.`;
		case "hands-full":
			return `${error.person} already holds ${error.max} things.`;
		case "too-heavy":
			return `Too heavy for ${error.person}: ${kgText(error.total)} in all, at most ${kgText(error.max)}.`;
		case "too-heavy-inside":
			return `Too heavy for ${error.item}: ${kgText(error.total)} inside, at most ${kgText(error.max)}.`;
		case "not-container":
			return `${error.item} cannot hold anything.`;
		case "inside-itself":
			return `${error.item} cannot go inside itself.`;
		case "no-room":
			return `No room for that shape there in ${error.item}.`;
		case "not-empty":
			return `Empty ${error.item} first.`;
		case "not-usable":
			return `This item cannot be used: ${error.item}.`;
		case "full":
			return "Already full, cannot use this item now.";
		case "asleep":
			return 'Character is asleep. Run "game char wake" first.';
		case "already-awake":
			return "Character is already awake.";
		case "no-stamina":
			return "Out of stamina. Stand still to recover.";
		case "too-weak":
			return "Too weak for that: lost too much blood.";
		case "too-tired":
			return "Too tired to run or train. Sleep to recover energy.";
		case "unconscious":
			return 'Character is unconscious. Another character can help with "game char interact revive <id>".';
		case "dead":
			return "Character is dead and will respawn at the hospital soon.";
		case "not-unconscious":
			return "Character is not unconscious.";
		case "already-reviving":
			return "Character is already being revived.";
		case "unknown-injury":
			return `Injury not found: ${error.injury}. Run "game char injuries" to see all injuries.`;
		case "already-bandaged":
			return `Injury ${error.injury} is already bandaged.`;
		case "too-many-injuries":
			return `A character can have at most ${error.max} injuries.`;
		case "bad-bleed":
			return `Bleeding must be an integer from 1 to ${error.max}.`;
		case "bad-points":
			return `Stat value must be an integer from ${error.min} to ${error.max}.`;
		case "stat-disabled":
			return `${error.name} is turned off in data/stats.csv.`;
		case "unknown-interaction":
			return `Interaction not found: ${error.code}. Use one of: ${error.known.join(", ")}.`;
		case "needs-item":
			return `Interaction ${error.interaction} needs an item: game char interact ${error.interaction} <item>.`;
		case "needs-into":
			return `Interaction ${error.interaction} needs --into <item>.`;
		case "needs-target":
			return `Interaction ${error.interaction} needs the ID of another character.`;
		case "takes-no":
			return `Interaction ${error.interaction} does not take --${error.what}.`;
		case "off-plane":
			return `Outside the world. Use x and y from -${error.max} to ${error.max} meters.`;
		case "too-far":
			return `Too far from ${error.target}: ${farText(error.distance)} away, must be within ${lengthText(error.range)}.`;
		case "on-self":
			return "A character cannot do this to itself.";
		case "target-dead":
			return `${error.target} is dead and will respawn soon.`;
		case "target-not-awake":
			return `${error.target} is asleep or unconscious.`;
		case "target-awake":
			return `${error.target} is awake and holds on to it.`;
		case "bad-speed":
			return "Speed must be an integer from 1 to 3600.";
		case "bad-wait":
			return "Wait must be between 1 second and 24 hours.";
		case "already-paused":
			return "The world is already paused.";
		case "not-paused":
			return "The world is already running.";
		case "bad-request":
			return 'The world rejected this request. Rebuild the CLI with "npm run build".';
		default:
			return unreachable(error);
	}
}

// Rounded up: "1.5m away, must be within 1.5m" would make no sense.
function farText(length: number): string {
	return lengthText(Math.ceil(length / MM_PER_CM) * MM_PER_CM);
}

export function replyErrorText(
	reply: Exclude<Reply, { kind: "ok" }>,
	port: number,
): string {
	switch (reply.kind) {
		case "unreachable":
			return `No world is running on port ${port}. Run "npm run dev" in another terminal.`;
		case "timeout":
			return "The world did not respond.";
		case "stopped":
			return "Interrupted.";
		case "not-a-world":
			return `Port ${port} is used by another program, not a game world.`;
		default:
			return unreachable(reply);
	}
}

export function parseErrorText(error: ParseError): string {
	switch (error.kind) {
		case "unknown-command":
			return `Unknown command: "game ${error.words}". Run "game help" to see all commands.`;
		case "unknown-option":
			return `Unknown option: ${error.option}. Run "game help" to see all options.`;
		case "option-not-allowed":
			return `${error.option} is not supported by this command.`;
		case "missing-option-value":
			return `${error.option} requires ${error.needs}.`;
		case "option-without-watch":
			return `${error.option} requires --watch.`;
		case "log-with-compact":
			return "--log and --compact cannot be used together.";
		case "one-character-only":
			return "This command accepts only one character.";
		case "missing":
			return `Missing ${MISSING_LABELS[error.what]}.`;
		case "too-many-words":
			return `Unexpected argument: "${error.word}".`;
		case "bad-stat":
			return `Unknown stat: ${error.text}. Use one of: ${STAT_CODES.join(", ")}.`;
		case "bad-part":
			return `Unknown body part: ${error.text}. Use one of: ${BODY_PARTS.join(", ")}.`;
		case "bad-number":
			return `"${error.text}" is not an integer.`;
		case "bad-item":
			return `"${error.text}" is not an item. Use a code like pho, or pho:12.`;
		case "bad-cell":
			return `"${error.text}" is not a cell. Use column and row from 0, like 2,0.`;
		case "bad-turn":
			return `"${error.text}" is not a turn. Use 0, 90, 180 or 270.`;
		case "bad-length":
			return `"${error.text}" is not a number of meters with at most 2 decimals.`;
		case "bad-duration":
			return `"${error.text}" is not a valid duration. Use an integer with s, m or h, like 30s, 20m, 1h.`;
		default:
			return unreachable(error);
	}
}

const MISSING_LABELS: Readonly<
	Record<Extract<ParseError, { kind: "missing" }>["what"], string>
> = {
	name: "character name",
	id: "character ID",
	item: 'item code, run "game item list" to see all items',
	stat: `stat: ${STAT_CODES.join(", ")}`,
	points: "stat value, an integer",
	injury: 'injury number, run "game char injuries" to see all injuries',
	part: `body part: ${BODY_PARTS.join(", ")}`,
	bleed: "bleeding, from 1 to 20",
	speed: "speed, from 1 to 3600",
	duration: "duration, like 30s, 20m, 1h",
	interaction: "interaction code, like hit",
	y: "y in meters",
};
