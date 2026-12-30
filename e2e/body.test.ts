import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import { openCity, readTables } from "./harness.ts";

test("hurt, look, bandage: the injury shows in both views", async () => {
	const city = await openCity();
	expect((await city.game("char", "injuries")).out).toBe(
		"Na: no injuries.\n",
	);
	expect((await city.game("char", "hurt", "left-arm", "10")).out).toMatch(
		/left arm injured, bleeding 10\/min\n$/,
	);
	const open = "Injury 1: left arm, bleeding 10/min";
	expect(lines(await city.game("char", "injuries"))).toEqual([open]);
	expect(lines(await city.game("body")).slice(-2)).toEqual([
		"Blood   ████████████████████ 100 falling",
		open,
	]);
	expect((await city.game("char", "bandage", "1")).out).toMatch(
		/left arm bandaged\n$/,
	);
	expect(lines(await city.game("char", "injuries"))).toEqual([
		"Injury 1: left arm, bandaged, bleeding 2.5/min, heals in 10 min",
	]);
	expect((await city.game("char", "bandage", "1")).code).toBe(1);
	expect((await city.game("char", "train")).out).toMatch(
		/started training\n$/,
	);
});

test("fainting, first aid, death and the hospital, as the terminal tells it", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("body", "set", "blood", "55");
	await city.game("body", "set", "blood", "40", "--char", "man");
	city.seconds(1);
	expect((await city.game("body")).out).toContain(
		"Na, unconscious from blood loss\n",
	);
	const refused = await city.game("char", "walk");
	expect(refused.err).toContain("game char revive");
	expect((await city.game("char", "revive")).out).toMatch(
		/received first aid\n$/,
	);
	expect((await city.game("body")).out).toMatch(
		/Na, unconscious from blood loss, receiving first aid\n[\s\S]*Blood .* rising\n/,
	);
	city.seconds(1);
	expect((await city.game("char", "list")).out).toContain(
		"dead from blood loss",
	);
	const dead = await city.game("body", "--char", "man");
	expect(dead.out).not.toMatch(/rising|falling/);
	city.seconds(60);
	const told = (await city.game("event", "--char", "na,man")).out;
	for (const line of [
		/Na +\| fell unconscious from blood loss/,
		/Na +\| regained consciousness/,
		/Mận +\| died from blood loss/,
		/Mận +\| respawned at the hospital/,
	]) {
		expect(told).toMatch(line);
	}
});

test("a restart keeps injuries, first aid and the sleep window", async () => {
	const city = await openCity();
	await city.game("world", "wait", "24m");
	await city.game("char", "sleep");
	await city.game("world", "wait", "16m");
	expect((await city.game("char", "wake")).out).toContain(
		"sleep window moved to 21:00-05:00",
	);
	await city.game("char", "hurt", "head", "3");
	await city.game("body", "set", "blood", "55");
	city.seconds(1);
	await city.game("char", "revive");
	const before = (await city.game("body")).out;
	await city.stop();
	const tables = readTables(city.folder.save);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(tables);
	expect((await again.game("body")).out).toBe(before);
});
