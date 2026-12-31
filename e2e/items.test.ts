import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import { type City, openCity, readTables } from "./harness.ts";

const interactIn =
	(city: City) =>
	(...words: string[]) =>
		city.game("char", "interact", ...words);

async function cityWith(...codes: string[]): Promise<City> {
	const city = await openCity();
	for (const code of codes) {
		await city.game("item", "create", code);
	}
	return city;
}

test("pack a hammer and an umbrella: the terminal draws the backpack", async () => {
	const city = await cityWith("backpack", "hammer", "umbrella");
	const interact = interactIn(city);
	expect(
		(await interact("put", "hammer", "--into", "backpack")).out,
	).toMatch(/Na +\| did put Búa into Balo\n$/);
	const put = ["put", "umbrella", "--into=backpack", "--at=2,1"];
	expect((await interact(...put)).err).toBe("");
	expect((await interact(...put, "--rot", "180")).err).toBe("");
	expect((await interact(...put.slice(0, 3), "--at", "0,0")).err).toBe(
		"No room for that shape there in Balo.\n",
	);
	expect(lines(await city.game("char", "items"))).toEqual([
		"Na, standing, carrying 2.5kg of at most 50kg",
		"In hand:",
		"  backpack:1 Balo 2.5kg, 1.6kg inside of at most 20kg",
		"      0 1 2 3 4",
		"    0 A A A . .",
		"    1 . A B . .",
		"    2 . A B . .",
		"    3 . . B B .",
		"    4 . . . . .",
		"    5 . . . . .",
		"    A hammer:2 Búa 1.2kg",
		"    B umbrella:3 Ô 0.4kg",
	]);
	expect((await city.game("body")).out).toContain(
		"carrying 2.5kg of at most 50kg\n",
	);
});

test("give, take, drop, pick up: between two people and the ground", async () => {
	const city = await cityWith("hammer");
	await city.game("char", "create", "Mận");
	const interact = interactIn(city);
	expect((await interact("give", "hammer", "2")).out).toMatch(
		/Na +\| did give Búa with Mận\n.*Mận +\| got give Búa from Na\n$/,
	);
	expect((await interact("take", "hammer", "2")).out).toMatch(
		/Na +\| did take Búa with Mận\n.*Mận +\| got take Búa from Na\n$/,
	);
	await interact("give", "hammer", "2");
	expect((await interact("drop", "hammer", "--char", "2")).out).toMatch(
		/Mận +\| did drop Búa\n$/,
	);
	expect(lines(await city.game("char", "items"))).toEqual([
		"Na, standing, carrying 0kg of at most 50kg",
		"In hand:",
		"  nothing",
		"On the ground:",
		"  hammer:1 Búa 1.2kg, 0m away",
	]);
	expect((await interact("pick_up", "hammer:1")).err).toBe("");
	expect((await interact("pick_up", "hammer")).err).toBe(
		'hammer is not within reach. Run "game char items" to see what is.\n',
	);
});

test("a restart keeps every item in its place", async () => {
	const city = await cityWith("backpack", "hammer", "pho");
	await interactIn(city)("put", "hammer", "--into", "backpack");
	await city.stop();
	const { things } = readTables(city.folder.save);
	expect(things).toMatchObject([
		{ place: "held", holder_id: 1 },
		{ place: "inside", container_id: 1, x: 0, y: 0, turn: 0 },
		{ place: "ground", x: 0, y: 0 },
	]);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save).things).toEqual(things);
});

test.each([
	[["put", "hammer", "--into", "backpack", "--at", "2"], "is not a cell"],
	[
		["put", "hammer", "--into", "backpack", "--rot", "45"],
		"is not a turn",
	],
	[["put", "hammer", "--into", "Balo"], "is not an item"],
	[["put", "hammer", "backpack"], "Unexpected argument"],
	[["give", "hammer", "1", "2"], "Unexpected argument"],
	[["give", "hammer"], "needs the ID of another character"],
])("asked wrong, %j: %s", async (words, message) => {
	const city = await cityWith("backpack", "hammer");
	const result = await interactIn(city)(...words);
	expect([result.code, result.err]).toEqual([
		1,
		expect.stringContaining(message),
	]);
});

test("the ground is shown up to 10m away, the nearest first", async () => {
	const city = await cityWith("hammer", "umbrella");
	const interact = interactIn(city);
	await interact("drop", "hammer");
	await city.game("char", "position", "2", "0");
	await interact("drop", "umbrella");
	await city.game("char", "position", "10", "0");
	expect(lines(await city.game("char", "items")).slice(3)).toEqual([
		"On the ground:",
		"  umbrella:2 Ô 0.4kg, 8m away",
		"  hammer:1 Búa 1.2kg, 10m away",
	]);
	await city.game("char", "position", "10.01", "0");
	const { out } = await city.game("char", "items");
	expect(out).toContain("umbrella:2");
	expect(out).not.toContain("hammer:1");
});
