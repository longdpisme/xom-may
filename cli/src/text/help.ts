import { DEFAULT_HEIGHT, MAX_HEIGHT, MIN_HEIGHT, STAT_CODES } from "@city/core";
import type { Group } from "../action.ts";

type Entry = readonly [group: Group, usage: string, meaning: string];

const ENTRIES: readonly Entry[] = [
	["time", "game time", "Show the game time, daytime or nighttime"],
	[
		"char",
		"game char create <name> [--height <cm>]",
		"Create a character, print its ID",
	],
	[
		"char",
		"game char list",
		"List all characters, * marks the selected one",
	],
	[
		"char",
		"game char switch <id>",
		"Select the character for later commands",
	],
	[
		"char",
		"game char use <item>",
		"Use an item: eat or drink it. Aliases: eat, drink",
	],
	[
		"char",
		"game char run | walk | stand | train",
		"Run, walk, stand still, train muscles",
	],
	["char", "game char sleep | wake", "Sleep, wake up"],
	["char", "game char injuries", "List injuries with their numbers"],
	["char", "game char bandage <n>", "Bandage injury n"],
	[
		"char",
		"game char position",
		"Show the position, how far everybody is and what is in reach",
	],
	[
		"char",
		"game char position <x> <y>",
		"Dev: put the character there at once, in meters",
	],
	[
		"char",
		"game char interact <code> [<item>] [<id>] [--part <part>]",
		"Do one of data/interactions/interactions.csv to someone close by",
	],
	[
		"char",
		"game char interact take | pick_up | drop <item>",
		"Take out or up, put down. With <id>: from someone close by",
	],
	[
		"char",
		"game char interact put <item> --into <item> [--at <x,y>] [--rot <n>]",
		"Pack it into a bag. Without --at: where it first fits",
	],
	[
		"char",
		"game char interact give <item> <id>",
		"Give it to someone close by",
	],
	[
		"char",
		"game char items",
		"Show what is in hand, in the bags and on the ground",
	],
	["char", "game char revive", "Dev: revive with nobody near"],
	[
		"char",
		"game char injure <part> <bleed>",
		"Dev: injure a body part, bleeding 1 to 20 a minute",
	],
	[
		"char",
		"game char reset",
		"Dev: reset the character to its initial state",
	],
	["body", "game body", "Show the activity, all stats and injuries"],
	[
		"body",
		"game body set <stat> <value>",
		`Dev: set ${STAT_CODES.join(", ")}`,
	],
	["stat", "game stat list", "List all stats and their numbers"],
	[
		"item",
		"game item list",
		"List all items: size, shape, effects, time to digest",
	],
	[
		"item",
		"game item create <code>",
		"Dev: make one, in hand or else on the ground",
	],
	["event", "game event", "Show the 20 latest events"],
	[
		"world",
		"game world speed <n>",
		"Dev: run the world 1 to 3600 times faster",
	],
	["world", "game world pause | resume", "Dev: pause, resume the world"],
	[
		"world",
		"game world wait <n>s|m|h",
		"Dev: skip ahead by seconds, minutes, hours",
	],
];

const OPTIONS: readonly string[] = [
	"--watch      time, body, event: keep watching. Press Ctrl+C to quit",
	"--log        with --watch, time or body: print a new line each second",
	"--compact    with --watch, body: bars and numbers only, no charts",
	"--char <id>  char, body, event, item create: use this character for this command",
	"             body and event accept several: 1,2",
	`--height <cm>  char create: ${MIN_HEIGHT} to ${MAX_HEIGHT}, ${DEFAULT_HEIGHT} by default`,
	"--at <x,y>   interact put: column and row of the top left corner, from 0",
	"--rot <n>    interact put: turn it clockwise by 0, 90, 180 or 270",
	"<item>       a code like pho, or pho:12 for one certain thing",
];

export function helpLines(group: Group | null): readonly string[] {
	const shown = ENTRIES.filter(
		([entryGroup]) => group === null || entryGroup === group,
	);
	const width = Math.max(...shown.map(([, usage]) => usage.length));
	const commands = shown.map(
		([, usage, meaning]) => `  ${usage.padEnd(width)}  ${meaning}`,
	);
	return [
		"Commands:",
		...commands,
		"",
		"Options:",
		...OPTIONS.map((option) => `  ${option}`),
	];
}
