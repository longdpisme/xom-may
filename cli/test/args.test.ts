import { expect, test } from "vitest";
import { runCli } from "./harness.ts";

// No world runs: these commands never reach one.
const game = (...args: string[]) => runCli(args, 1, "/nowhere", () => {});

test("help lists every command", async () => {
	const { out } = await game("help");
	const words = [
		"time create list switch use eat drink",
		"run walk stand train sleep wake reset",
		"injuries bandage revive injure fat muscle blood",
		"position interact items --part --into --at --rot",
		"body set item event speed pause resume wait",
		"--watch --log --compact --char --height",
	];
	for (const word of words.join(" ").split(" ")) {
		expect(out).toContain(word);
	}
	expect((await game()).out).toBe(out);
});

test.each([
	["time --log", "--watch"],
	["body --log", "--watch"],
	["body --compact", "--watch"],
	["body --watch --log --compact", "together"],
	["time --watch --compact", "--compact"],
	["char run --watch", "--watch"],
	["char fly", "game help"],
	["char run --char 1,2", "only one character"],
	["body set hydration", "Missing"],
	["body set mood 5", "satiety"],
	["body --cha na", "--cha"],
	["body --char", "--char"],
	["char create Na --height", "a height in cm"],
	["char create Na --height tall", "not an integer"],
	["char create Na --height 165,170", "not an integer"],
	["char run --height 170", "--height"],
	["time now", "game help"],
	["char bandage", "injury number"],
	["char position 1", "y in meters"],
	["char position 1 2.345", "number of meters"],
	["char position 1 2 3", "Unexpected"],
	["char interact", "interaction code"],
	["char interact hit Na", "is not an item"],
	["char interact hit 2 3", "Unexpected"],
	["char interact use 2 pho bun", "Unexpected"],
	["char interact hit 2 --part nose", "Unknown body part"],
	["char interact put pho --into", "is not an item"],
	["char use pho --into backpack", "--into"],
	["char use pho:x", "is not an item"],
	["item create", "item code"],
	["char injure --part head", "--part"],
	["char revive 2", "Unexpected"],
	["char bandage x", "not an integer"],
	["char injure", "body part"],
	["char injure tail 5", "left-arm"],
	["char injure head", "bleeding"],
	["char injuries --char 1,2", "only one character"],
])("game %s is refused with a reason", async (command, reason) => {
	const result = await game(...command.split(" "));
	expect([result.code, result.out, result.err]).toEqual([
		1,
		"",
		expect.stringContaining(reason),
	]);
});
