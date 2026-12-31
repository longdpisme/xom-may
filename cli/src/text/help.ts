import { DEFAULT_HEIGHT, MAX_HEIGHT, MIN_HEIGHT, STAT_CODES } from "@city/core";
import type { Group } from "../args.ts";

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
		"game char use <item> [--on <id>]",
		"Use an item, on yourself or someone close by. Aliases: eat, drink",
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
		"game char where",
		"Show the position, how far everybody is and what is in reach",
	],
	[
		"char",
		"game char move <x> <y>",
		"Go to a point, in meters. Walks, or runs if running",
	],
	["char", "game char touch | push <id>", "Touch, push someone close by"],
	[
		"char",
		"game char hit <id> [<part>]",
		"Hit someone close by, on the torso by default",
	],
	["char", "game char revive <id>", "Revive someone close by"],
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
		"List all items: size, effects, time to digest",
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
	"--char <id>  char, body, event: use this character for this command",
	"             body and event accept several: 1,2",
	`--height <cm>  char create: ${MIN_HEIGHT} to ${MAX_HEIGHT}, ${DEFAULT_HEIGHT} by default`,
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
