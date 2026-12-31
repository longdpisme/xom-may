import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import { editFile, openCity, readTables, tryStart } from "./harness.ts";

test("hit from too far, walk closer, hit: as the terminal tells it", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "4", "6", "--char", "2");
	city.seconds(5);
	const far = await city.game("char", "hit", "2");
	expect(far.err).toBe(
		"Too far from Mận: 3m away, must be within 1.5m.\n",
	);
	expect(far.code).toBe(1);
	expect((await city.game("char", "move", "4", "5")).out).toMatch(
		/started walking\n.*heading to 4, 5\n$/,
	);
	city.seconds(5);
	expect((await city.game("char", "hit", "2", "head")).out).toMatch(
		/Na +\| hit Mận\n.*Mận +\| hit by Na\n.*Mận +\| head injured, bleeding 2\/min\n$/,
	);
	expect((await city.game("event")).out).toMatch(
		/Na +\| arrived at 4, 5\n/,
	);
});

test("where shows the place, the way, people, doors and reach", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "4", "6");
	city.seconds(1);
	expect(lines(await city.game("char", "where"))).toEqual([
		"Na, walking, heading to 4, 6",
		"Nhà (home), 8m x 6m, at 4, 4.4",
		"đi bộ 1.4m/s, chạy 5.0m/s",
		"ID      NAME       POSITION  DISTANCE  IN REACH",
		"2       Mận        4, 3      1.4m      Đánh",
		"street  Đường phố  4, 6      1.6m      -",
	]);
});

test("through a door, back after a restart, revive with a helper", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("body", "set", "blood", "55", "--char", "2");
	expect((await city.game("char", "revive", "2")).out).toMatch(
		/Na +\| started reviving Mận\n.*Mận +\| being revived\n$/,
	);
	expect((await city.game("char", "enter", "street")).err).toContain(
		"Too far from the door: 3m away",
	);
	await city.game("char", "move", "4", "6");
	city.seconds(5);
	expect((await city.game("char", "enter", "street")).out).toContain(
		"entered Đường phố",
	);
	expect((await city.game("char", "hit", "2")).err).toBe(
		"Too far: Mận is in another place.\n",
	);
	await city.game("char", "move", "20.5", "0");
	city.seconds(2);
	const before = (await city.game("char", "where")).out;
	await city.stop();
	const tables = readTables(city.folder.save);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(tables);
	expect((await again.game("char", "where")).out).toBe(before);
	expect(before).toContain("heading to 20.5, 0");
});

test("a range edited in actions.csv counts after a restart", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "move", "4", "6");
	city.seconds(5);
	expect((await city.game("char", "hit", "2")).code).toBe(1);
	await city.stop();
	editFile(city.folder.space.actions, "hit,Đánh,1.5", "hit,Đánh,3");
	const again = await openCity(city.folder);
	expect((await again.game("char", "hit", "2")).code).toBe(0);
});

test("a door with no way back stops the start and says where", async () => {
	const city = await openCity();
	await city.stop();
	const { doors } = city.folder.space;
	editFile(doors, "street,home,5,0\n", "");
	expect(await tryStart(city.folder)).toEqual({
		kind: "error",
		message: `${doors} line 2, to: no door leads back, add a line for the other side`,
	});
});
