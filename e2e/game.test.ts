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
		"average",
		"165cm, 61.8kg, BMI 22.7, 19.4% body fat",
		"tốc độ 60, sức mạnh 50, sức bền 55",
		"sleep window 22:00-06:00",
		"Độ no      ████████████████░░░░ 80% falling",
		"Nước       ████████████████░░░░ 80% falling",
		"Năng lượng ████████████████░░░░ 80% falling",
		"Thể lực    ████████████████████ 100% steady",
		"Máu        ████████████████████ 100% steady",
		"Nhịp tim   █████░░░░░░░░░░░░░░░ 70bpm steady",
		"Thân nhiệt ███████████░░░░░░░░░ 37.0°C steady",
		"Mỡ         ██████░░░░░░░░░░░░░░ 12.0kg steady",
		"Cơ         ██████░░░░░░░░░░░░░░ 28.0kg steady",
		"Độ sạch    ████████████████░░░░ 80% falling",
		"Rượu       ░░░░░░░░░░░░░░░░░░░░ 0% steady",
		"Độc        ░░░░░░░░░░░░░░░░░░░░ 0% steady",
	]);
});

test("hydration 70 standing shows a falling bar, 0 shows still and thirsty", async () => {
	const city = await openCity();
	await city.game("body", "set", "hydration", "70");
	expect((await city.game("body")).out).toContain(
		"Nước       ██████████████░░░░░░ 70% falling\n",
	);
	await city.game("body", "set", "hydration", "0");
	const { out } = await city.game("body");
	expect(out).toContain("Nước       ░░░░░░░░░░░░░░░░░░░░ 0% steady\n");
	expect(out).toContain("Na, standing\naverage, thirsty\n");
});

test("speed 60 in settings: two real seconds later it is 07:00 and hydration 79", async () => {
	const city = await openCity(
		makeFolder(SETTINGS.replace("speed = 1", "speed = 60")),
	);
	city.seconds(2);
	expect((await city.game("time")).out).toBe("Day 1, 07:00, daytime\n");
	expect((await city.game("body")).out).toContain("79% falling");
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
		"Nước       ██████████████░░░░░░ 70% falling",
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
	expect((await city.game("char", "switch", "2")).code).toBe(0);
	await other.game("char", "switch", "1");
	expect(lines(await city.game("char", "list"))).toEqual([
		"  1   Na    running",
		"* 2   Mận   standing",
	]);
	await city.eat("banh_mi");
	await city.game("char", "walk", "--char", "1");
	const both = await city.game("body", "--char", "1,2");
	expect(both.out).toMatch(
		/Na, walking\n(?:.*\n){4}(?:(?!digesting).)*\nNước[\s\S]*Mận, standing\n(?:.*\n){4}.*digesting 30%/,
	);
	expect((await other.game("time")).code).toBe(0);
	for (const bad of [
		["char", "switch", "bong"],
		["char", "switch", "3"],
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
	await city.game("char", "switch", "2");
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
	appendFileSync(folder.items.items, "cam,Cam,food,0.2,0.2,,#\n");
	appendFileSync(folder.items.consumables, "cam,eat,5\n");
	appendFileSync(folder.items.item_effects, "cam,satiety,add,15\n");
	const city = await openCity(folder);
	const rows = lines(await city.game("item", "list")).map((row) =>
		row.split(/ {2,}/),
	);
	expect(rows).toContainEqual([
		"soy_milk",
		"Sữa đậu nành",
		"drink",
		"0.3kg",
		"0.3l",
		"#/#",
		"-",
		"drink",
		"10min",
		"+10% độ no, +30% nước, +20% cơ gain",
	]);
	expect(rows).toContainEqual([
		"cam",
		"Cam",
		"food",
		"0.2kg",
		"0.2l",
		"#",
		"-",
		"eat",
		"5min",
		"+15% độ no",
	]);
	expect(rows).toHaveLength(39);
	await city.eat("cam");
	expect((await city.game("body")).out).toContain("digesting 15");
});

test("eat and drink equal use; an unknown item is an error", async () => {
	const results = [];
	for (const verb of ["use", "eat", "drink"]) {
		const city = await openCity();
		await city.game("item", "create", "pho");
		const { out } = await city.game("char", verb, "pho");
		results.push(out + (await city.game("body")).out);
		expect((await city.game("char", verb, "bong")).code).toBe(1);
	}
	expect(new Set(results).size).toBe(1);
});

test("restart keeps everything, fractions and meals included", async () => {
	const city = await openCity();
	await city.eat("pho");
	await city.game("char", "run");
	city.seconds(7);
	await city.stop();
	const before = readTables(city.folder.save);
	const again = await openCity(city.folder);
	expect(readTables(again.folder.save)).toEqual(before);
	expect((await again.game("body")).out).toMatch(
		/Na, running\n(?:.*\n){4}Độ no .*digesting 40/,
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
	["day_length = 48", "day_length = 0", "clock.day_length"],
	['start_time = "06:00"', 'start_time = "25:00"', "clock.start_time"],
	["tick_rate = 1", "tick_rate = 3", "tick_rate"],
	["tick_rate = 1", "tickRate = 1", "invalid tickRate: unknown key"],
	["speed = 1", "speed = 0", "speed"],
	["[clock]", '[checks]\nrange = "no"\n[clock]', "checks.range"],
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
	const pho = "pho,eat,20";
	for (const [bad, where] of [
		[`${pho}\n${pho}`, "consumables.csv line 3, item_code"],
		["pho,wear,20", "consumables.csv line 2, action"],
		["pho,eat,0", "consumables.csv line 2, digest_time"],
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

test("a tall character: height and weight show, a wrong height is refused", async () => {
	const city = await openCity();
	const tall = ["char", "create", "Mận", "--height"];
	expect((await city.game(...tall, "201")).err).toContain("140 to 200");
	expect((await city.game(...tall, "180")).code).toBe(0);
	expect((await city.game("body", "--char", "2")).out).toContain(
		"180cm, 65.9kg, ",
	);
});
