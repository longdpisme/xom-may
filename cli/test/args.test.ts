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
		"where move touch push hit --on",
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
	["char move", "x and y in meters"],
	["char move 1", "y in meters"],
	["char move 1 2.345", "number of meters"],
	["char move 1 2 3", "Unexpected"],
	["char touch", "character ID"],
	["char push x", "not an integer"],
	["char use pho --on", "a character ID"],
	["char use pho --on 1,2", "not an integer"],
	["char walk --on 2", "--on"],
	["char hit", "character ID"],
	["char hit Na", "not an integer"],
	["char hit 2 nose", "Unknown body part"],
	["char hit 2 head 5", "Unexpected"],
	["char revive 2 3", "Unexpected"],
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
