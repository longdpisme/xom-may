import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { lines, makeFolder, openCity, SETTINGS, tryStart } from "./harness.ts";

const readLog = (path: string) =>
	readFileSync(path, "utf8")
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));

test("new world: Na standing, clock at day 1, 06:00", async () => {
	const city = await openCity();
	expect((await city.game("time")).out).toBe("Day 1, 06:00, daytime\n");
	expect((await city.game("char", "list")).out).toBe(
		"* na   Na   standing\n",
	);
	const body = await city.game("body");
	expect(lines(body)).toEqual([
		"Day 1, 06:00, daytime",
		"Na, standing",
		"Food    ████████████████░░░░ 80 falling",
		"Water   ████████████████░░░░ 80 falling",
		"Energy  ████████████████░░░░ 80 falling",
		"Stamina ████████████████████ 100 steady",
	]);
});

test("water 70 standing shows a falling bar, 0 shows still and tired", async () => {
	const city = await openCity();
	await city.game("body", "set", "water", "70");
	expect((await city.game("body")).out).toContain(
		"Water   ██████████████░░░░░░ 70 falling\n",
	);
	await city.game("body", "set", "water", "0");
	const { out } = await city.game("body");
	expect(out).toContain("Water   ░░░░░░░░░░░░░░░░░░░░ 0 steady\n");
	expect(out).toContain("Na, standing, tired\n");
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
	await city.game("char", "create", "Mận");
	await city.game("char", "run");
	expect((await city.game("char", "use", "man")).code).toBe(0);
	await other.game("char", "use", "na");
	expect(lines(await city.game("char", "list"))).toEqual([
		"  na    Na    running",
		"* man   Mận   standing",
	]);
	await city.game("char", "consume", "banh-mi");
	await city.game("char", "walk", "--char", "na");
	const both = await city.game("body", "--char", "na,man");
	expect(both.out).toMatch(
		/Na, walking\n(?:(?!digesting).)*\nWater[\s\S]*Mận, standing\n.*digesting 30/,
	);
	expect((await other.game("time")).code).toBe(0);
	for (const bad of [
		["char", "use", "bong"],
		["char", "run", "--char", "bong"],
	]) {
		expect((await city.game(...bad)).code).toBe(1);
	}
	expect((await city.game("char", "list")).out).toContain("* man");
});

test("a selected character missing from a fresh world asks to choose again", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	await city.game("char", "use", "man");
	const fresh = await openCity({
		...makeFolder(),
		selection: city.folder.selection,
	});
	writeFileSync(
		city.folder.selection,
		JSON.stringify({ [fresh.port]: "man" }),
	);
	const result = await fresh.game("char", "run");
	expect([result.code, result.err]).toEqual([
		1,
		expect.stringContaining("Select another"),
	]);
});

test("item list shows every item; an added item works after a restart", async () => {
	const folder = makeFolder();
	const banana =
		'\n[[items]]\ncode = "chuoi"\nname = "Chuối"\nfood = 15\nminutes = 5\n';
	writeFileSync(
		folder.items,
		readFileSync(folder.items, "utf8") + banana,
	);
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
	const before = readFileSync(city.folder.save, "utf8");
	const again = await openCity(city.folder);
	expect(readFileSync(again.folder.save, "utf8")).toBe(before);
	expect((await again.game("body")).out).toMatch(
		/Na, running\nFood .*digesting 40/,
	);
});

test("saves every real second without any command", async () => {
	const city = await openCity();
	city.seconds(3);
	expect(JSON.parse(readFileSync(city.folder.save, "utf8")).time).toBe(
		60,
	);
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
	const pho =
		'[[items]]\ncode = "pho"\nname = "Phở"\nfood = 40\nminutes = 20\n';
	for (const items of [
		pho + pho,
		pho.replace("food = 40", ""),
		pho.replace("20", "0"),
	]) {
		const folder = makeFolder(SETTINGS, items);
		const result = await tryStart(folder);
		expect(result).toEqual({
			kind: "error",
			message: expect.stringContaining("pho"),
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
		char: "na",
		kind: "out-of-stamina",
	});
});

test("a log that cannot be written is a warning, the world goes on", async () => {
	const folder = makeFolder();
	const city = await openCity({ ...folder, events: folder.dir });
	expect(city.terminal.join("\n")).toContain("Warning");
	expect((await city.game("time")).code).toBe(0);
});

test("help lists every command", async () => {
	const city = await openCity();
	const { out } = await city.game("help");
	const words = [
		"time create list use consume eat drink",
		"run walk stand sleep wake reset",
		"body set item event speed pause resume wait",
		"--watch --log --compact --char",
	];
	for (const word of words.join(" ").split(" ")) {
		expect(out).toContain(word);
	}
	expect((await city.game()).out).toBe(out);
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
	const city = await openCity();
	const result = await city.game(...command.split(" "));
	expect([result.code, result.out, result.err]).toEqual([
		1,
		"",
		expect.stringContaining(reason),
	]);
});
