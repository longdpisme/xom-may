import type { Group } from "../args.ts";

type Entry = readonly [group: Group, usage: string, meaning: string];

const ENTRIES: readonly Entry[] = [
	["time", "game time", "Show the game time, daytime or nighttime"],
	["char", "game char create <name>", "Create a character, print its ID"],
	["char", "game char list", "List all characters, * marks the selected one"],
	["char", "game char use <id>", "Select the character for later commands"],
	["char", "game char consume <item>", "Eat or drink an item. Aliases: eat, drink"],
	["char", "game char run | walk | stand", "Run, walk, stand still"],
	["char", "game char sleep | wake", "Sleep, wake up"],
	["char", "game char reset", "Dev: reset the character to its initial state"],
	["body", "game body", "Show the activity and all stats"],
	["body", "game body set <stat> <value>", "Dev: set food, water, energy or stamina"],
	["item", "game item list", "List all food and drinks"],
	["event", "game event", "Show the 20 latest events"],
	["world", "game world speed <n>", "Dev: run the world 1 to 3600 times faster"],
	["world", "game world pause | resume", "Dev: pause, resume the world"],
	["world", "game world wait <n>s|m|h", "Dev: skip ahead by seconds, minutes, hours"],
];

const OPTIONS: readonly string[] = [
	"--watch            keep watching, for time, body, event. Press Ctrl+C to quit",
	"--log              with --watch, for time and body: print one line per second instead of redrawing",
	"--char <id>        use this character for this command only. body and event accept several: na,man",
];

export function helpLines(group: Group | null): readonly string[] {
	const shown = ENTRIES.filter(([entryGroup]) => group === null || entryGroup === group);
	const width = Math.max(...shown.map(([, usage]) => usage.length));
	const commands = shown.map(([, usage, meaning]) => `  ${usage.padEnd(width)}  ${meaning}`);
	return [
		"Commands:",
		...commands,
		"",
		"Options:",
		...OPTIONS.map((option) => `  ${option}`),
	];
}
