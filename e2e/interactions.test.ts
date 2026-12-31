import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import { editFile, openCity, readTables } from "./harness.ts";

test("hit from too far, walk closer, hit: as the terminal tells it", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "-3", "0", "--char", "2");
	city.seconds(5);
	const far = await city.game("char", "hit", "2");
	expect(far.err).toBe(
		"Too far from Mận: 3m away, must be within 1.5m.\n",
	);
	expect(far.code).toBe(1);
	expect((await city.game("char", "move", "-2", "0")).out).toMatch(
		/started walking\n.*heading to -2, 0\n$/,
	);
	city.seconds(5);
	expect((await city.game("char", "hit", "2", "head")).out).toMatch(
		/Na +\| hit Mận\n.*Mận +\| hit by Na\n.*Mận +\| head injured, bleeding 2\/min\n$/,
	);
	expect((await city.game("event")).out).toMatch(
		/Na +\| arrived at -2, 0\n/,
	);
});

test("touch, push, use on someone, revive: both are told", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	expect((await city.game("char", "touch", "2")).out).toMatch(
		/Na +\| touched Mận\n.*Mận +\| touched by Na\n$/,
	);
	expect((await city.game("char", "push", "2")).out).toMatch(
		/Na +\| pushed Mận\n.*Mận +\| pushed by Na\n$/,
	);
	for (const on of [["--on", "2"], ["--on=2"]]) {
		expect(
			(await city.game("char", "use", "pho", ...on)).out,
		).toMatch(
			/Na +\| used an item on Mận\n.*Mận +\| got an item from Na\n.*Mận +\| used Phở bò/,
		);
	}
	await city.game("body", "set", "blood", "55", "--char", "2");
	expect((await city.game("char", "revive", "2")).out).toMatch(
		/Na +\| started reviving Mận\n.*Mận +\| helped by Na\n.*Mận +\| being revived\n$/,
	);
});

test("where shows the way, the pace, people and reach", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "0", "6");
	city.seconds(1);
	expect(lines(await city.game("char", "where"))).toEqual([
		"Na, walking, at 0, 1.4, heading to 0, 6",
		"walk 1.4m/s, run 5.0m/s",
		"ID  NAME  POSITION  DISTANCE  IN REACH",
		"2   Mận   0, 0      1.4m      Đánh",
	]);
});

test("a restart on the way, with a new range in the file", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "-20.5", "0");
	city.seconds(2);
	const before = (await city.game("char", "where")).out;
	expect((await city.game("char", "touch", "2")).code).toBe(1);
	await city.stop();
	const { characters } = readTables(city.folder.save);
	const file = city.folder.interactions.interactions;
	editFile(file, "touch,Chạm,1", "touch,Chạm,3");
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save).characters).toEqual(characters);
	expect((await again.game("char", "where")).out).toBe(
		before.replace(" -\n", " Chạm\n"),
	);
	expect((await again.game("char", "touch", "2")).code).toBe(0);
});
