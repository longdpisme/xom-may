import { expect, test } from "vitest";
import {
	advance,
	apply,
	type CharacterCommand,
	clock,
	decode,
	parseItems,
	parseSettings,
	type World,
	type WorldEvent,
} from "../src/index.ts";
import {
	act,
	character,
	create,
	createError,
	type Doing,
	eat,
	errorOf,
	food,
	fresh,
	kinds,
	move,
	points,
	RULES,
	run,
	set,
	settings,
	wait,
} from "./harness.ts";
import { STATS } from "./stats.ts";

const MINUTE = 60;

test("clock: two real seconds are one game minute, 24 minutes reach night", () => {
	const at = (seconds: number, data?: object) =>
		clock(wait(fresh, seconds), settings(data).clock);
	expect(at(0)).toEqual({ day: 1, hour: 6, minute: 0, period: "day" });
	expect(at(1)).toEqual(at(0));
	expect(at(2)).toEqual({ day: 1, hour: 6, minute: 1, period: "day" });
	expect(at(24 * MINUTE)).toEqual({
		day: 1,
		hour: 18,
		minute: 0,
		period: "night",
	});
	expect(at(36 * MINUTE)).toEqual({
		day: 2,
		hour: 0,
		minute: 0,
		period: "night",
	});
	expect(at(48 * MINUTE)).toEqual({
		day: 2,
		hour: 6,
		minute: 0,
		period: "day",
	});
	const short = { clock: { day_length: 24, night_start: "19:00" } };
	expect(at(13 * MINUTE, short)).toEqual({
		day: 1,
		hour: 19,
		minute: 0,
		period: "night",
	});
});

test.each([
	[
		"running with food",
		act(act(set(fresh, { satiety: 20 }), eat("pho")), move("run")),
		3600,
	],
	[
		"stats near 0",
		act(
			set(fresh, { satiety: 1, hydration: 1, energy: 1 }),
			move("run"),
		),
		600,
	],
	[
		"food near 100, still digesting",
		act(set(fresh, { satiety: 69 }), eat("banh_mi")),
		600,
	],
])("one long wait equals many short ones: %s", (_, start, seconds) => {
	const once = advance(start, RULES, seconds);
	let world = start;
	const events: WorldEvent[] = [];
	for (let i = 0; i < seconds; i++) {
		const next = advance(world, RULES, 1);
		world = next.world;
		events.push(...next.events);
	}
	expect({ world, events }).toEqual(once);
});

test("20 ticks a second equal 1 tick a second while rates stay the same", () => {
	const start = act(set(fresh, { satiety: 50 }), eat("pho"));
	expect(
		advance(
			start,
			{ ...RULES, settings: settings({ tick_rate: 20 }) },
			24000,
		).world,
	).toEqual(wait(start, 1200));
});

test("setting a stat changes only that stat, and rejects bad points", () => {
	const world = set(fresh, { hydration: 5 });
	expect(points(world, "hydration")).toBe(5);
	expect({ ...character(world).body, hydration: 0 }).toEqual({
		...character(fresh).body,
		hydration: 0,
	});
	for (const bad of [101, -1, 2.5]) {
		expect(
			errorOf(fresh, {
				kind: "set",
				stat: "hydration",
				points: bad,
			}),
		).toBe("bad-points");
	}
});

test("reset while asleep and meals: like new, clock unchanged", () => {
	const world = wait(act(act(fresh, eat("pho")), { kind: "sleep" }), 100);
	const after = act(world, { kind: "reset" });
	expect(character(after)).toEqual(character(fresh));
	expect(after.time).toBe(world.time);
});

test("reaching 0 is one event, also when set to 0 by hand", () => {
	const drained = advance(
		set(fresh, { hydration: 1 }),
		RULES,
		2 * MINUTE,
	);
	expect(kinds(drained.events)).toEqual(["empty"]);
	expect(advance(drained.world, RULES, 600).events).toEqual([]);
	const command: CharacterCommand = {
		kind: "set",
		stat: "hydration",
		points: 0,
	};
	const result = apply(set(fresh, { hydration: 5 }), RULES, {
		kind: "character",
		id: 1,
		command,
	});
	expect(result.kind === "ok" && kinds(result.events)).toEqual([
		"stat-set",
		"empty",
	]);
});

test("stamina set to 0 while running: run is refused, one tick later walking", () => {
	const world = set(act(fresh, move("run")), { stamina: 0 });
	expect(errorOf(world, move("run"))).toBe("no-stamina");
	const next = advance(world, RULES, 1);
	expect(character(next.world).activity).toBe("walk");
	expect(kinds(next.events)).toEqual(["out-of-stamina"]);
	expect(advance(next.world, RULES, 10).events).toEqual([]);
});

test("running 99 seconds: stamina 1; one more: 0, walking, run refused", () => {
	const almost = wait(act(fresh, move("run")), 99);
	expect([points(almost, "stamina"), character(almost).activity]).toEqual(
		[1, "run"],
	);
	const next = advance(almost, RULES, 1);
	expect([
		points(next.world, "stamina"),
		character(next.world).activity,
	]).toEqual([0, "walk"]);
	expect(kinds(next.events)).toEqual(["out-of-stamina"]);
	expect(errorOf(next.world, move("run"))).toBe("no-stamina");
});

test("ids: 1 to 5 in the order of creation; duplicate names refused, NFD too", () => {
	const world = ["Mận", "Man", "Bà Tư", "Đạt"].reduce(
		(next, name) => create(next, name),
		fresh,
	);
	expect(world.characters.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
	expect(createError(world, "mận")).toBe("duplicate-name");
	expect(createError(world, "mận".normalize("NFD"))).toBe(
		"duplicate-name",
	);
	expect(createError(fresh, "李小龙")).toBe("none");
});

test("names: 2 to 16 letters, digits, single spaces; at most 20 characters", () => {
	for (const bad of ["A", "a".repeat(17), "Na@", "A  B", ""]) {
		expect(createError(fresh, bad)).toBe("bad-name");
	}
	expect(createError(fresh, "Ab")).toBe("none");
	expect(createError(fresh, "ậ".normalize("NFD").repeat(16))).toBe(
		"none",
	);
	const names = Array.from(
		{ length: 19 },
		(_, index) => `Người ${index}`,
	);
	expect(
		createError(
			names.reduce((next, name) => create(next, name), fresh),
			"Thêm",
		),
	).toBe("too-many-characters");
});

test("a later character starts its own countdown", () => {
	const world = wait(create(wait(fresh, 60), "Mận"), 59);
	const bar = (next: World, id: number) =>
		Math.ceil(points(next, "hydration", id));
	expect([bar(world, 1), bar(world, 2)]).toEqual([80, 80]);
	const later = wait(world, 1);
	expect([bar(later, 1), bar(later, 2)]).toEqual([79, 80]);
});

const COMMANDS: Readonly<Record<string, Doing>> = {
	train: move("train"),
	bandage: { kind: "bandage", injury: 1 },
	revive: { kind: "revive" },
	use: eat("water"),
	stand: move("stand"),
	walk: move("walk"),
	run: move("run"),
	sleep: { kind: "sleep" },
	wake: { kind: "wake" },
	set: { kind: "set", stat: "satiety", points: 50 },
	reset: { kind: "reset" },
};
const AWAKE = {
	train: "train",
	bandage: "unknown-injury",
	revive: "not-unconscious",
	stand: "stand",
	walk: "walk",
	run: "run",
	sleep: "sleep",
	wake: "already-awake",
	reset: "stand",
};
const ASLEEP = {
	train: "asleep",
	bandage: "asleep",
	revive: "not-unconscious",
	use: "asleep",
	stand: "asleep",
	walk: "asleep",
	run: "asleep",
	sleep: "asleep",
	wake: "stand",
	set: "sleep",
	reset: "stand",
};
test.each([
	["stand", { use: "stand", set: "stand", ...AWAKE }],
	["walk", { use: "walk", set: "walk", ...AWAKE }],
	["run", { use: "run", set: "run", ...AWAKE }],
	["train", { use: "train", set: "train", ...AWAKE }],
	["sleep", ASLEEP],
])("every command while %s", (from, expected) => {
	const start = act(fresh, COMMANDS[from] ?? move("stand"));
	const outcomes = Object.entries(COMMANDS).map(([name, command]) => {
		const before = structuredClone(start);
		const result = run(start, command);
		expect(start).toEqual(before);
		const outcome =
			result.kind === "ok"
				? character(result.world).activity
				: result.error.kind;
		return [name, outcome];
	});
	expect(Object.fromEntries(outcomes)).toEqual(expected);
});

test.each(["stand", "walk", "run", "train"] as const)(
	"%s again: no error, no event",
	(to) => {
		const world = act(fresh, move(to));
		const again = apply(world, RULES, {
			kind: "character",
			id: 1,
			command: move(to),
		});
		expect(again).toEqual({ kind: "ok", world, events: [] });
	},
);

test("sleep and wake at once: standing, no stat changes", () => {
	const world = act(act(act(fresh, move("run")), { kind: "sleep" }), {
		kind: "wake",
	});
	expect(character(world)).toEqual(character(fresh));
});

test("bread at food 75: 84 after 5 minutes, 100 after 15, nothing pending", () => {
	const ate = act(set(fresh, { satiety: 75 }), eat("banh_mi"));
	expect(points(ate, "satiety")).toBe(75);
	expect(Math.ceil(points(wait(ate, 5 * MINUTE), "satiety"))).toBe(84);
	const done = wait(ate, 15 * MINUTE);
	expect(points(done, "satiety")).toBe(100);
	expect(character(done).body.meals).toEqual([]);
});

test("iced tea at water 20: 25 after 1 minute, 43 after 5", () => {
	const drank = act(set(fresh, { hydration: 20 }), eat("iced_tea"));
	expect(Math.ceil(points(wait(drank, MINUTE), "hydration"))).toBe(25);
	expect(Math.ceil(points(wait(drank, 5 * MINUTE), "hydration"))).toBe(
		43,
	);
});

test("soy milk at 50 and 50: food 58, water 75 after 10 minutes", () => {
	const world = wait(
		act(
			set(fresh, { satiety: 50, hydration: 50 }),
			eat("soy_milk"),
		),
		600,
	);
	expect([
		Math.ceil(points(world, "satiety")),
		points(world, "hydration"),
	]).toEqual([58, 75]);
});

test("bread and pho together digest side by side", () => {
	const ate = act(
		act(set(fresh, { satiety: 20 }), eat("banh_mi")),
		eat("pho"),
	);
	const result = advance(ate, RULES, 15 * MINUTE);
	expect(kinds(result.events)).toEqual(["digested"]);
	expect(Math.ceil(points(result.world, "satiety"))).toBe(77);
	const [pho] = character(result.world).body.meals;
	expect(pho).toMatchObject({
		item: "pho",
		elapsed: 18000,
		duration: 24000,
	});
});

test("full counts what is still pending; one hungry stat is enough", () => {
	const ate = act(
		set(fresh, { satiety: 75, hydration: 70 }),
		eat("banh_mi"),
	);
	expect(errorOf(ate, eat("pho"))).toBe("full");
	expect(errorOf(ate, eat("water"))).toBe("none");
	expect(
		errorOf(
			set(fresh, { satiety: 100, hydration: 50 }),
			eat("soy_milk"),
		),
	).toBe("none");
	expect(errorOf(fresh, eat("bong"))).toBe("unknown-item");
	expect(errorOf(fresh, eat("ghe"))).toBe("not-usable");
});

test("food keeps digesting in sleep", () => {
	const ate = act(act(set(fresh, { satiety: 50 }), eat("pho")), {
		kind: "sleep",
	});
	expect(points(wait(ate, 20 * MINUTE), "satiety")).toBe(85);
});

test("at 0 for food and water you can still eat, run and sleep", () => {
	const world = set(fresh, { satiety: 0, hydration: 0 });
	for (const command of [
		eat("pho"),
		move("run"),
		{ kind: "sleep" } as const,
	]) {
		expect(errorOf(world, command)).toBe("none");
	}
});

test("save and load give the same world, with fractions and meals", () => {
	const world = wait(act(act(fresh, eat("pho")), move("run")), 7);
	expect(decode(structuredClone(world), STATS)).toEqual({
		kind: "ok",
		world,
	});
});

test("a broken save is refused", () => {
	const good = structuredClone(act(fresh, eat("pho")));
	const na = character(good);
	const broken = [
		{ ...good, time: -1 },
		{ ...good, characters: [na, na] },
		{ ...good, characters: [{ ...na, activity: "fly" }] },
		{
			...good,
			characters: [
				{ ...na, body: { ...na.body, satiety: 1.5 } },
			],
		},
		{
			...good,
			characters: [
				{
					...na,
					body: { ...na.body, meals: [{}] },
				},
			],
		},
	];
	for (const data of [null, "", [], ...broken]) {
		expect(decode(data, STATS).kind).toBe("error");
	}
});

test.each([
	[{ clock: { day_length: 0 } }, "clock.day_length"],
	[{ clock: { start_time: "25:00" } }, "clock.start_time"],
	[{ clock: { day_start: "19:00" } }, "clock.day_start"],
	[{ checks: { range: "no" } }, "checks.range"],
	[{ checks: { rage: false } }, "checks.rage"],
	[{ tick_rate: 3 }, "tick_rate"],
	[{ speed: 0 }, "speed"],
	[{ speed: 3601 }, "speed"],
	[{ main_character: "@" }, "main_character"],
	[{ tickrate: 5 }, "tickrate"],
])("bad settings %j name the entry", (data, where) => {
	expect(parseSettings(data)).toMatchObject({
		kind: "error",
		error: { where },
	});
});

const A = {
	code: "a",
	name: "A",
	kind: "food",
	weight: "1",
	volume: "1",
	shape: "#",
};
const EAT_A = { item_code: "a", action: "eat", digest_time: "1" };
const FILL_A = { item_code: "a", stat: "satiety", mode: "add", amount: "1" };
const BOX_A = { item_code: "a", width: "3", height: "2", max_load: "5" };
const GOOD_ITEMS = {
	containers: [],
	items: [A],
	consumables: [EAT_A],
	item_effects: [FILL_A],
};

test("items take their abilities and effects by code", () => {
	const items = [A, { ...A, code: "b" }];
	const consumables = [{ ...EAT_A, item_code: "b" }, EAT_A];
	const item_effects = [
		FILL_A,
		{ ...FILL_A, item_code: "b", stat: "toxin", amount: "-0.5" },
		{ ...FILL_A, item_code: "b", stat: "muscle", mode: "boost" },
	];
	const [a, b] = parsedItems({
		items,
		consumables,
		item_effects,
		containers: [BOX_A],
	});
	const plain = food("a", "A", { satiety: 1 }, 1);
	const box = { kind: "container", width: 3, height: 2, maxLoad: 5 };
	expect(a).toEqual({ ...plain, abilities: [...plain.abilities, box] });
	expect(b?.abilities).toEqual([
		{
			kind: "consumable",
			action: "eat",
			digestTime: 1,
			effects: [
				{ stat: "toxin", mode: "add", amount: -0.5 },
				{ stat: "muscle", mode: "boost", amount: 1 },
			],
		},
	]);
});

function parsedItems(rows: Parameters<typeof parseItems>[0]) {
	const result = parseItems(rows);
	if (result.kind === "error") {
		throw new Error(JSON.stringify(result.error));
	}
	return result.value;
}

test.each([
	["items", [], null, "no-items"],
	["items", [{ ...A, code: "A!" }], [0, "code"], "code"],
	["items", [A, A], [1, "code"], "duplicate-code"],
	["items", [{ ...A, name: " " }], [0, "name"], "text"],
	["items", [{ ...A, kind: "" }], [0, "kind"], "code"],
	["items", [{ ...A, kind: "Đồ" }], [0, "kind"], "code"],
	["items", [{ ...A, weight: "0" }], [0, "weight"], "decimal"],
	["items", [{ ...A, volume: "" }], [0, "volume"], "decimal"],
	[
		"items",
		[{ ...A, durability_max: "0" }],
		[0, "durability_max"],
		"integer",
	],
	...["", "...", "##/#", "#x", "#/", "#".repeat(11)].map(
		(bad) =>
			[
				"items",
				[{ ...A, shape: bad }],
				[0, "shape"],
				"shape",
			] as const,
	),
	["containers", [{ ...BOX_A, width: "0" }], [0, "width"], "integer"],
	["containers", [{ ...BOX_A, height: "11" }], [0, "height"], "integer"],
	[
		"containers",
		[{ ...BOX_A, max_load: "" }],
		[0, "max_load"],
		"decimal",
	],
	["containers", [BOX_A, BOX_A], [1, "item_code"], "duplicate-code"],
	[
		"containers",
		[{ ...BOX_A, item_code: "b" }],
		[0, "item_code"],
		"unknown-item",
	],
	[
		"consumables",
		[{ ...EAT_A, action: "wear" }],
		[0, "action"],
		"one-of",
	],
	["consumables", [EAT_A, EAT_A], [1, "item_code"], "duplicate-code"],
	[
		"consumables",
		[EAT_A, { ...EAT_A, item_code: "b" }],
		[1, "item_code"],
		"unknown-item",
	],
	...["", "0", "1.5", "121"].map(
		(bad) =>
			[
				"consumables",
				[{ ...EAT_A, digest_time: bad }],
				[0, "digest_time"],
				"integer",
			] as const,
	),
	["item_effects", [{ ...FILL_A, stat: "luck" }], [0, "stat"], "one-of"],
	["item_effects", [{ ...FILL_A, mode: "set" }], [0, "mode"], "one-of"],
	[
		"item_effects",
		[FILL_A, { ...FILL_A, item_code: "b" }],
		[1, "item_code"],
		"unknown-item",
	],
	["item_effects", [FILL_A, FILL_A], [1, "mode"], "duplicate-code"],
	...["", "many", "-101", "101", "1e1", "0.001"].map(
		(bad) =>
			[
				"item_effects",
				[{ ...FILL_A, amount: bad }],
				[0, "amount"],
				"decimal",
			] as const,
	),
	[
		"item_effects",
		[{ ...FILL_A, amount: "0" }],
		[0, "amount"],
		"not-zero",
	],
] as const)("bad rows in %s %j: at %j, %s", (table, rows, at, kind) => {
	const cell = at === null ? null : { row: at[0], column: at[1] };
	expect(parseItems({ ...GOOD_ITEMS, [table]: rows })).toMatchObject({
		kind: "error",
		error: { table, cell, rule: { kind } },
	});
});

test("an item can do nothing but be carried", () => {
	const [, b] = parsedItems({
		...GOOD_ITEMS,
		items: [A, { ...A, code: "b", kind: "stone" }],
	});
	expect(b).toMatchObject({ kind: "stone", abilities: [] });
});

test("a consumable with no effect at all is refused", () => {
	expect(parseItems({ ...GOOD_ITEMS, item_effects: [] })).toMatchObject({
		kind: "error",
		error: {
			table: "consumables",
			cell: { row: 0, column: "item_code" },
			rule: { kind: "no-effect" },
		},
	});
});

test("an hour awake from 06:00 crosses one night: energy 39", () => {
	const awake = wait(set(fresh, { energy: 100 }), 60 * MINUTE);
	expect([
		Math.ceil(points(awake, "energy")),
		points(awake, "satiety"),
		points(awake, "hydration"),
	]).toEqual([39, 65, 50]);
});
