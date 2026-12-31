import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import {
	editFile,
	makeFolder,
	openCity,
	readTables,
	SETTINGS,
} from "./harness.ts";

test("hit from too far, come closer, hit: as the terminal tells it", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "position", "-3", "0", "--char", "2");
	const far = await city.game("char", "interact", "hit", "2");
	expect(far.err).toBe(
		"Too far from Mận: 3m away, must be within 1.5m.\n",
	);
	expect(far.code).toBe(1);
	expect((await city.game("char", "position", "-2", "0")).out).toMatch(
		/Na +\| placed at -2, 0\n$/,
	);
	expect(
		(
			await city.game(
				"char",
				"interact",
				"hit",
				"2",
				"--part",
				"head",
			)
		).out,
	).toMatch(
		/Na +\| did hit on Mận\n.*Mận +\| got hit from Na\n.*Mận +\| head injured, bleeding 2\/min\n$/,
	);
});

test("an item for someone else, reviving, a code that is not there", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	const interact = (...words: string[]) =>
		city.game("char", "interact", ...words);
	await city.game("item", "create", "pho");
	expect((await interact("use", "2", "pho")).out).toMatch(
		/Na +\| did use Phở bò with Mận\n.*Mận +\| got use Phở bò from Na\n.*Mận +\| used Phở bò/,
	);
	await city.game("body", "set", "blood", "55", "--char", "2");
	expect((await interact("revive", "2")).out).toMatch(
		/Na +\| did revive on Mận\n.*Mận +\| got revive from Na\n.*Mận +\| being revived\n$/,
	);
	expect((await interact("kick", "2")).err).toBe(
		"Interaction not found: kick. Use one of: use, touch, push, hit, revive, put, take, pick_up, drop, give.\n",
	);
	expect((await interact("use", "2")).err).toBe(
		"Interaction use needs an item: game char interact use <item>.\n",
	);
	expect((await interact("touch", "2", "--part", "head")).err).toBe(
		"Interaction touch does not take --part.\n",
	);
});

test("position shows people and what is in reach", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "position", "0", "1.4");
	expect(lines(await city.game("char", "position"))).toEqual([
		"Na, standing, at 0, 1.4",
		"ID  NAME  POSITION  DISTANCE  IN REACH",
		"2   Mận   0, 0      1.4m      hit",
	]);
});

test("a restart keeps the position and takes a new line of the file", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "position", "-2.05", "0");
	await city.stop();
	const { characters } = readTables(city.folder.save);
	const file = city.folder.interactions.interactions;
	editFile(file, "revive,", "kick,Đá,3,8,injure,2.5\nrevive,");
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save).characters).toEqual(characters);
	expect((await again.game("char", "position")).out).toContain(
		"2.05m     kick",
	);
	expect((await again.game("char", "interact", "kick", "2")).out).toMatch(
		/Mận +\| torso injured, bleeding 5\/min\n$/,
	);
});

test("range check off: a warning at the start, then a hit from afar", async () => {
	const warning = /^Warning: checks.range is false/;
	const strict = await openCity();
	expect(strict.terminal).not.toContainEqual(
		expect.stringMatching(warning),
	);
	const city = await openCity(
		makeFolder(`${SETTINGS}[checks]\nrange = false\n`),
	);
	expect(city.terminal).toContainEqual(expect.stringMatching(warning));
	await city.game("char", "create", "Mận");
	await city.game("char", "position", "500", "0");
	expect((await city.game("char", "interact", "hit", "2")).out).toMatch(
		/Na +\| did hit on Mận\n/,
	);
	expect((await city.game("char", "position")).out).toMatch(
		/500m +use, touch, push, hit/,
	);
});
