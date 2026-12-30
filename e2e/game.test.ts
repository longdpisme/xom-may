import {
	appendFileSync,
	existsSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { expect, test } from "vitest";
import { lines } from "../cli/test/harness.ts";
import {
	makeFolder,
	openCity,
	readTables,
	SETTINGS,
	tryStart,
} from "./harness.ts";

const readLog = (path: string) =>
	readFileSync(path, "utf8")
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));

test("new world: Na standing, clock at day 1, 06:00", async () => {
	const city = await openCity();
	expect((await city.game("time")).out).toBe("Day 1, 06:00, daytime\n");
	expect((await city.game("char", "list")).out).toBe(
		"* 1   Na   standing\n",
	);
	const body = await city.game("body");
	expect(lines(body)).toEqual([
		"Day 1, 06:00, daytime",
		"Na, standing",
		"average, sleep window 22:00-06:00",
		"Food    ████████████████░░░░ 80 falling",
		"Water   ████████████████░░░░ 80 falling",
		"Energy  ████████████████░░░░ 80 falling",
		"Stamina ████████████████████ 100 steady",
		"Fat     ██████░░░░░░░░░░░░░░ 30 steady",
		"Muscle  ██████░░░░░░░░░░░░░░ 30 steady",
		"Blood   ████████████████████ 100 steady",
	]);
});

test("water 70 standing shows a falling bar, 0 shows still and thirsty", async () => {
	const city = await openCity();
	await city.game("body", "set", "water", "70");
	expect((await city.game("body")).out).toContain(
		"Water   ██████████████░░░░░░ 70 falling\n",
	);
	await city.game("body", "set", "water", "0");
	const { out } = await city.game("body");
	expect(out).toContain("Water   ░░░░░░░░░░░░░░░░░░░░ 0 steady\n");
	expect(out).toContain("Na, standing\naverage, thirsty, sleep");
});

test("speed 60 in settings: two real seconds later it is 07:00 and water 79", async () => {
	const city = await openCity(
		makeFolder(SETTINGS.replace("speed = 1", "speed = 60")),
	);
	city.seconds(2);
	expect((await city.game("time")).out).toBe("Day 1, 07:00, daytime\n");
	expect((await city.game("body")).out).toContain("79 falling");
});

test("speed can change while running, bad speeds keep the old one, reopening resets it", async () => {
	const city = await openCity();
	expect((await city.game("world", "speed", "60")).code).toBe(0);
	for (const bad of ["0", "3601", "1.5"]) {
		expect((await city.game("world", "speed", bad)).code).toBe(1);
	}
	city.seconds(1);
	expect((await city.game("time")).out).toContain("06:30");
	await city.stop();
	const again = await openCity(city.folder);
	again.seconds(2);
	expect((await again.game("time")).out).toContain("06:31");
});

test("pause stops time but not wait, pause twice and resume twice are errors", async () => {
	const city = await openCity();
	expect((await city.game("world", "resume")).code).toBe(1);
	expect((await city.game("world", "pause")).code).toBe(0);
	expect((await city.game("world", "pause")).code).toBe(1);
	city.seconds(100);
	expect((await city.game("time")).out).toContain("06:00");
	expect((await city.game("world", "wait", "20m")).out).toBe(
		"Day 1, 16:00, daytime\n",
	);
	expect((await city.game("body")).out).toContain(
		"Water   ██████████████░░░░░░ 70 falling",
	);
	await city.game("world", "resume");
	city.seconds(2);
	expect((await city.game("time")).out).toContain("16:01");
});

test.each(["0s", "25h", "-5s", "1,5m", "1.5m", "5"])(
	"wait %s is refused",
	async (duration) => {
		const city = await openCity();
		expect((await city.game("world", "wait", duration)).code).toBe(
			1,
		);
		expect((await city.game("time")).out).toContain("06:00");
	},
);

test("git-like selection: remembered per world, --char does not change it", async () => {
	const city = await openCity();
	const other = await openCity({
		...makeFolder(),
		selection: city.folder.selection,
	});
	expect((await city.game("char", "create", "Mận")).out).toBe(
		"Created Mận, ID 2.\n",
	);
	await city.game("char", "run");
	expect((await city.game("char", "use", "2")).code).toBe(0);
	await other.game("char", "use", "1");
	expect(lines(await city.game("char", "list"))).toEqual([
		"  1   Na    running",
		"* 2   Mận   standing",
	]);
	await city.game("char", "consume", "banh-mi");
	await city.game("char", "walk", "--char", "1");
	const both = await city.game("body", "--char", "1,2");
	expect(both.out).toMatch(
		/Na, walking\n.*\n(?:(?!digesting).)*\nWater[\s\S]*Mận, standing\n.*\n.*digesting 30/,
	);
	expect((await other.game("time")).code).toBe(0);
	for (const bad of [
		["char", "use", "bong"],
		["char", "use", "3"],
		["char", "run", "--char", "bong"],
		["char", "run", "--char", "3"],
	]) {
		expect((await city.game(...bad)).code).toBe(1);
	}
	expect((await city.game("char", "list")).out).toContain("* 2");
});

test("a selected character missing from a fresh world asks to choose again", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "use", "2");
	const fresh = await openCity({
		...makeFolder(),
		selection: city.folder.selection,
	});
	writeFileSync(
		city.folder.selection,
		JSON.stringify({ [fresh.port]: 2 }),
	);
	const result = await fresh.game("char", "run");
	expect([result.code, result.err]).toEqual([
		1,
		expect.stringContaining("Select another"),
	]);
});

test("item list shows every item; an added item works after a restart", async () => {
	const folder = makeFolder();
	appendFileSync(folder.items.items, "chuoi,Chuối,food\n");
	appendFileSync(folder.items.consumables, "chuoi,15,,5\n");
	const city = await openCity(folder);
	const rows = lines(await city.game("item", "list")).map((row) =>
		row.split(/ {2,}/),
	);
	expect(rows).toContainEqual([
		"sua-dau-nanh",
		"Sữa đậu nành",
		"10",
		"30",
		"10 min",
	]);
	expect(rows).toContainEqual(["chuoi", "Chuối", "15", "0", "5 min"]);
	expect(rows).toHaveLength(8);
	await city.game("char", "consume", "chuoi");
	expect((await city.game("body")).out).toContain("digesting 15");
});

test("eat and drink equal consume; an unknown item is an error", async () => {
	const results = [];
	for (const verb of ["consume", "eat", "drink"]) {
		const city = await openCity();
		const { out } = await city.game("char", verb, "pho");
		results.push(out + (await city.game("body")).out);
		expect((await city.game("char", verb, "bong")).code).toBe(1);
	}
	expect(new Set(results).size).toBe(1);
});

test("restart keeps everything, fractions and meals included", async () => {
	const city = await openCity();
	await city.game("char", "eat", "pho");
	await city.game("char", "run");
	city.seconds(7);
	await city.stop();
	const before = readTables(city.folder.save);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(before);
	expect((await again.game("body")).out).toMatch(
		/Na, running\n.*\nFood .*digesting 40/,
	);
});

test("saves every real second without any command", async () => {
	const city = await openCity();
	city.seconds(3);
	expect(readTables(city.folder.save).world).toEqual([
		{ id: 1, time: 60 },
	]);
});

test("a broken save stops the start, names the path and stays untouched", async () => {
	const folder = makeFolder();
	writeFileSync(folder.save, "{broken");
	const result = await tryStart(folder);
	expect(result).toEqual({
		kind: "error",
		message: expect.stringContaining(folder.save),
	});
	expect(readFileSync(folder.save, "utf8")).toBe("{broken");
});

test.each([
	["day_minutes = 48", "day_minutes = 0", "clock.day_minutes"],
	['start_time = "06:00"', 'start_time = "25:00"', "clock.start_time"],
	["tick_rate = 1", "tick_rate = 3", "tick_rate"],
	["tick_rate = 1", "tickRate = 1", "invalid tickRate: unknown key"],
	["speed = 1", "speed = 0", "speed"],
])(
	"bad setting %s -> %s: names it, no world, no save",
	async (from, to, where) => {
		const folder = makeFolder(SETTINGS.replace(from, to));
		const result = await tryStart(folder);
		expect(result).toEqual({
			kind: "error",
			message: expect.stringContaining(where),
		});
		expect(existsSync(folder.save)).toBe(false);
	},
);

test("bad items stop the start and name the item", async () => {
	const pho = "pho,40,,20";
	for (const [bad, where] of [
		[`${pho}\n${pho}`, "consumables.csv line 4, code"],
		["pho,,,20", "consumables.csv line 3, food"],
		["pho,40,,0", "consumables.csv line 3, minutes"],
	] as const) {
		const folder = makeFolder();
		const path = folder.items.consumables;
		const good = readFileSync(path, "utf8");
		writeFileSync(path, good.replace(pho, bad));
		const result = await tryStart(folder);
		expect(result).toEqual({
			kind: "error",
			message: expect.stringContaining(where),
		});
		expect(existsSync(folder.save)).toBe(false);
	}
});

test("a second world on the same port fails and leaves the first and its save alone", async () => {
	const city = await openCity();
	const second = makeFolder();
	const result = await tryStart(second, city.port);
	expect(result.kind).toBe("error");
	expect(existsSync(second.save)).toBe(false);
	expect((await city.game("time")).code).toBe(0);
});

test("no world running: the CLI says to run npm run dev", async () => {
	const city = await openCity();
	await city.stop();
	const result = await city.game("time");
	expect([result.code, result.err]).toEqual([
		1,
		expect.stringContaining("npm run dev"),
	]);
});

test("the log file has every event in order, and a restart appends", async () => {
	const city = await openCity();
	await city.game("char", "run");
	city.seconds(100);
	await city.stop();
	const again = await openCity(city.folder);
	await again.game("char", "stand");
	expect(readLog(city.folder.events).map(({ kind }) => kind)).toEqual([
		"created",
		"activity",
		"out-of-stamina",
		"activity",
	]);
	expect(readLog(city.folder.events)[2]).toEqual({
		at: "1970-01-01T00:00:00.000Z",
		day: 1,
		time: "06:50",
		char: 1,
		kind: "out-of-stamina",
		to: "walk",
	});
});

test("a log that cannot be written is a warning, the world goes on", async () => {
	const folder = makeFolder();
	const city = await openCity({ ...folder, events: folder.dir });
	expect(city.terminal.join("\n")).toContain("Warning");
	expect((await city.game("time")).code).toBe(0);
});
