import { expect, test } from "vitest";
import { runCli } from "./harness.ts";

// No world runs: these commands never reach one.
const game = (...args: string[]) => runCli(args, 1, "/nowhere", () => {});

test("help lists every command", async () => {
	const { out } = await game("help");
	const words = [
		"time create list use consume eat drink",
		"run walk stand sleep wake reset",
		"body set item event speed pause resume wait",
		"--watch --log --compact --char",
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
	["char run --char na,man", "only one character"],
	["body set water", "Missing"],
	["body set mood 5", "food"],
	["body --cha na", "--cha"],
	["body --char", "--char"],
	["time now", "game help"],
])("game %s is refused with a reason", async (command, reason) => {
	const result = await game(...command.split(" "));
	expect([result.code, result.out, result.err]).toEqual([
		1,
		"",
		expect.stringContaining(reason),
	]);
});
