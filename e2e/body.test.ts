import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import { openCity, readTables } from "./harness.ts";

test("injure, look, bandage: the injury shows in both views", async () => {
	const city = await openCity();
	expect((await city.game("char", "injuries")).out).toBe(
		"Na: no injuries.\n",
	);
	expect(
		(await city.game("char", "injure", "left-arm", "10")).out,
	).toMatch(/left arm injured, bleeding 10\/min\n$/);
	const open = "Injury 1: left arm, bleeding 10/min";
	expect(lines(await city.game("char", "injuries"))).toEqual([open]);
	const body = lines(await city.game("body"));
	expect(body).toContain("Máu        ████████████████████ 100% falling");
	expect(body.at(-1)).toBe(open);
	expect((await city.game("char", "bandage", "1")).out).toMatch(
		/left arm bandaged\n$/,
	);
	expect(lines(await city.game("char", "injuries"))).toEqual([
		"Injury 1: left arm, bandaged, bleeding 2.5/min, heals in 10min",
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
	await city.game("body", "set", "blood", "40", "--char", "2");
	city.seconds(1);
	expect((await city.game("body")).out).toContain(
		"Na, unconscious from blood loss\n",
	);
	const refused = await city.game("char", "walk");
	expect(refused.err).toContain("game char interact revive");
	expect((await city.game("char", "revive")).out).toMatch(
		/being revived\n$/,
	);
	expect((await city.game("body")).out).toMatch(
		/Na, unconscious from blood loss, being revived\n[\s\S]*Máu .* rising\n/,
	);
	city.seconds(1);
	expect((await city.game("char", "list")).out).toContain(
		"dead from blood loss",
	);
	const dead = await city.game("body", "--char", "2");
	expect(dead.out).not.toMatch(/rising|falling/);
	city.seconds(60);
	const told = (await city.game("event", "--char", "1,2")).out;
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
	await city.game("char", "injure", "head", "3");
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

test("spoiled rice: sick, then well again, both in the event log", async () => {
	const city = await openCity();
	expect((await city.game("char", "eat", "spoiled_rice")).out).toContain(
		"used Cơm thiu, digesting +15% độ no, +40% độc",
	);
	await city.game("world", "wait", "9m");
	const body = (await city.game("body")).out;
	expect(body).toMatch(/average, sick/);
	expect(body).toMatch(/tốc độ 48, sức mạnh 40, sức bền 39/);
	await city.game("world", "wait", "20m");
	const events = lines(await city.game("event"));
	expect(events.filter((line) => /sick/.test(line))).toEqual([
		expect.stringMatching(/ \| now sick$/),
		expect.stringMatching(/ \| no longer sick$/),
	]);
});

test("four energy drinks at once: dizzy, then unconscious", async () => {
	const city = await openCity();
	await city.game("body", "set", "energy", "10");
	for (let can = 0; can < 4; can++) {
		await city.game("char", "drink", "energy_drink");
	}
	await city.game("world", "wait", "3m");
	expect((await city.game("body")).out).toContain("dizzy");
	await city.game("world", "wait", "2m");
	expect((await city.game("body")).out).toContain(
		"unconscious from a racing heart",
	);
	await city.game("char", "revive", "--char", "1");
	await city.game("world", "wait", "4m");
	expect((await city.game("body")).out).toMatch(
		/Na, standing[\s\S]*Nhịp tim .* 7[01]bpm/,
	);
});

test("too much rice wine: drunk, unconscious, dead from alcohol", async () => {
	const city = await openCity();
	for (let glass = 0; glass < 4; glass++) {
		await city.game("char", "drink", "rice_wine");
	}
	await city.game("world", "wait", "5m");
	expect((await city.game("body")).out).toContain("drunk");
	await city.game("char", "drink", "rice_wine");
	await city.game("char", "drink", "rice_wine");
	await city.game("world", "wait", "3m");
	expect((await city.game("body")).out).toContain(
		"unconscious from alcohol",
	);
	await city.game("world", "wait", "3m");
	expect((await city.game("event")).out).toContain("| died from alcohol");
});
