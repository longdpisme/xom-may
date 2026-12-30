import { expect, test } from "vitest";
import {
	advance,
	apply,
	type Character,
	type CharacterCommand,
	clock,
	createWorld,
	decode,
	type Item,
	PARTS_PER_POINT,
	parseItems,
	parseSettings,
	type Settings,
	type Stat,
	type World,
	type WorldEvent,
} from "../src/index.ts";

function food(
	code: string,
	name: string,
	points: { food?: number; water?: number },
	minutes: number,
): Item {
	const ability = {
		kind: "consumable",
		food: 0,
		water: 0,
		...points,
		minutes,
	} as const;
	return { code, name, kind: "food", abilities: [ability] };
}

const ITEMS: readonly Item[] = [
	food("banh-mi", "Bánh mì", { food: 30 }, 15),
	food("pho", "Phở", { food: 40 }, 20),
	food("nuoc-loc", "Nước lọc", { water: 30 }, 5),
	food("tra-da", "Trà đá", { water: 25 }, 5),
	food("sua-dau-nanh", "Sữa đậu nành", { food: 10, water: 30 }, 10),
	{ code: "ghe", name: "Ghế", kind: "food", abilities: [] },
];
const SLOW = { tickRate: 1 };
const MINUTE = 60;

function settings(data: object = {}): Settings {
	const result = parseSettings({ tick_rate: 1, ...data });
	if (result.kind === "error") {
		throw new Error(result.error.where);
	}
	return result.value;
}

function create(world: World, name: string): World {
	const result = apply(world, ITEMS, { kind: "create", name });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

function act(world: World, command: CharacterCommand, id = "na"): World {
	const result = apply(world, ITEMS, { kind: "character", id, command });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

function errorOf(world: World, command: CharacterCommand): string {
	const result = apply(world, ITEMS, {
		kind: "character",
		id: "na",
		command,
	});
	return result.kind === "error" ? result.error.kind : "none";
}

function createError(world: World, name: string): string {
	const result = apply(world, ITEMS, { kind: "create", name });
	return result.kind === "error" ? result.error.kind : "none";
}

function wait(world: World, seconds: number): World {
	return advance(world, SLOW, seconds).world;
}

function character(world: World, id = "na"): Character {
	const found = world.characters.find((entry) => entry.id === id);
	if (found === undefined) {
		throw new Error(id);
	}
	return found;
}

function points(world: World, stat: Stat, id = "na"): number {
	return character(world, id).body[stat] / PARTS_PER_POINT;
}

function set(world: World, stats: Partial<Record<Stat, number>>): World {
	return Object.entries(stats).reduce(
		(next, [stat, value]) =>
			act(next, {
				kind: "set",
				stat: stat as Stat,
				points: value,
			}),
		world,
	);
}

const kinds = (events: readonly WorldEvent[]) =>
	events.map((event) => event.body.kind);
const eat = (item: string): CharacterCommand => ({ kind: "consume", item });
const move = (to: "stand" | "walk" | "run"): CharacterCommand => ({
	kind: "move",
	to,
});
const fresh = create(createWorld(), "Na");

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
	const short = { clock: { day_minutes: 24, night_start: "19:00" } };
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
		act(act(set(fresh, { food: 20 }), eat("pho")), move("run")),
		3600,
	],
	[
		"stats near 0",
		act(set(fresh, { food: 1, water: 1, energy: 1 }), move("run")),
		600,
	],
	[
		"food near 100, still digesting",
		act(set(fresh, { food: 69 }), eat("banh-mi")),
		600,
	],
])("one long wait equals many short ones: %s", (_, start, seconds) => {
	const once = advance(start, SLOW, seconds);
	let world = start;
	const events: WorldEvent[] = [];
	for (let i = 0; i < seconds; i++) {
		const next = advance(world, SLOW, 1);
		world = next.world;
		events.push(...next.events);
	}
	expect({ world, events }).toEqual(once);
});

test("20 ticks a second for 20 minutes equals 1 tick a second", () => {
	const start = act(fresh, eat("pho"));
	expect(advance(start, { tickRate: 20 }, 24000).world).toEqual(
		wait(start, 1200),
	);
});

test("setting a stat changes only that stat, and rejects bad points", () => {
	const world = set(fresh, { water: 5 });
	expect(points(world, "water")).toBe(5);
	expect({ ...character(world).body, water: 0 }).toEqual({
		...character(fresh).body,
		water: 0,
	});
	for (const bad of [101, -1, 2.5]) {
		expect(
			errorOf(fresh, {
				kind: "set",
				stat: "water",
				points: bad,
			}),
		).toBe("bad-points");
	}
});

test("reset while asleep and digesting: like new, clock unchanged", () => {
	const world = wait(act(act(fresh, eat("pho")), { kind: "sleep" }), 100);
	const after = act(world, { kind: "reset" });
	expect(character(after)).toEqual(character(fresh));
	expect(after.time).toBe(world.time);
});

test("reaching 0 is one event, also when set to 0 by hand", () => {
	const drained = advance(set(fresh, { water: 1 }), SLOW, 2 * MINUTE);
	expect(kinds(drained.events)).toEqual(["empty"]);
	expect(advance(drained.world, SLOW, 600).events).toEqual([]);
	const command: CharacterCommand = {
		kind: "set",
		stat: "water",
		points: 0,
	};
	const result = apply(set(fresh, { water: 5 }), ITEMS, {
		kind: "character",
		id: "na",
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
	const next = advance(world, SLOW, 1);
	expect(character(next.world).activity).toBe("walk");
	expect(kinds(next.events)).toEqual(["out-of-stamina"]);
	expect(advance(next.world, SLOW, 10).events).toEqual([]);
});

test("running 99 seconds: stamina 1; one more: 0, walking, run refused", () => {
	const almost = wait(act(fresh, move("run")), 99);
	expect([points(almost, "stamina"), character(almost).activity]).toEqual(
		[1, "run"],
	);
	const next = advance(almost, SLOW, 1);
	expect([
		points(next.world, "stamina"),
		character(next.world).activity,
	]).toEqual([0, "walk"]);
	expect(kinds(next.events)).toEqual(["out-of-stamina"]);
	expect(errorOf(next.world, move("run"))).toBe("no-stamina");
});

test("ids: man, man-2, ba-tu, dat; duplicate names refused, NFD too", () => {
	const world = ["Mận", "Man", "Bà Tư", "Đạt"].reduce(create, fresh);
	expect(world.characters.map(({ id }) => id)).toEqual([
		"na",
		"man",
		"man-2",
		"ba-tu",
		"dat",
	]);
	expect(createError(world, "mận")).toBe("duplicate-name");
	expect(createError(world, "mận".normalize("NFD"))).toBe(
		"duplicate-name",
	);
	expect(create(fresh, "李小龙").characters.at(-1)?.id).toBe("char");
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
	expect(createError(names.reduce(create, fresh), "Thêm")).toBe(
		"too-many-characters",
	);
});

test("a later character starts its own countdown", () => {
	const world = wait(create(wait(fresh, 60), "Mận"), 59);
	const bar = (next: World, id: string) =>
		Math.ceil(points(next, "water", id));
	expect([bar(world, "na"), bar(world, "man")]).toEqual([80, 80]);
	const later = wait(world, 1);
	expect([bar(later, "na"), bar(later, "man")]).toEqual([79, 80]);
});

const COMMANDS: Readonly<Record<string, CharacterCommand>> = {
	consume: eat("nuoc-loc"),
	stand: move("stand"),
	walk: move("walk"),
	run: move("run"),
	sleep: { kind: "sleep" },
	wake: { kind: "wake" },
	set: { kind: "set", stat: "food", points: 50 },
	reset: { kind: "reset" },
};
const AWAKE = {
	stand: "stand",
	walk: "walk",
	run: "run",
	sleep: "sleep",
	wake: "already-awake",
	reset: "stand",
};
const ASLEEP = {
	consume: "asleep",
	stand: "asleep",
	walk: "asleep",
	run: "asleep",
	sleep: "asleep",
	wake: "stand",
	set: "sleep",
	reset: "stand",
};
test.each([
	["stand", { consume: "stand", set: "stand", ...AWAKE }],
	["walk", { consume: "walk", set: "walk", ...AWAKE }],
	["run", { consume: "run", set: "run", ...AWAKE }],
	["sleep", ASLEEP],
])("every command while %s", (from, expected) => {
	const start = act(fresh, COMMANDS[from] ?? move("stand"));
	const outcomes = Object.entries(COMMANDS).map(([name, command]) => {
		const before = structuredClone(start);
		const result = apply(start, ITEMS, {
			kind: "character",
			id: "na",
			command,
		});
		expect(start).toEqual(before);
		const outcome =
			result.kind === "ok"
				? character(result.world).activity
				: result.error.kind;
		return [name, outcome];
	});
	expect(Object.fromEntries(outcomes)).toEqual(expected);
});

test.each(["stand", "walk", "run"] as const)(
	"%s again: no error, no event",
	(to) => {
		const world = act(fresh, move(to));
		const again = apply(world, ITEMS, {
			kind: "character",
			id: "na",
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
	const ate = act(set(fresh, { food: 75 }), eat("banh-mi"));
	expect(points(ate, "food")).toBe(75);
	expect(Math.ceil(points(wait(ate, 5 * MINUTE), "food"))).toBe(84);
	const done = wait(ate, 15 * MINUTE);
	expect(points(done, "food")).toBe(100);
	expect(character(done).body.digesting).toEqual([]);
});

test("iced tea at water 20: 25 after 1 minute, 43 after 5", () => {
	const drank = act(set(fresh, { water: 20 }), eat("tra-da"));
	expect(Math.ceil(points(wait(drank, MINUTE), "water"))).toBe(25);
	expect(Math.ceil(points(wait(drank, 5 * MINUTE), "water"))).toBe(43);
});

test("soy milk at 50 and 50: food 58, water 75 after 10 minutes", () => {
	const world = wait(
		act(set(fresh, { food: 50, water: 50 }), eat("sua-dau-nanh")),
		600,
	);
	expect([
		Math.ceil(points(world, "food")),
		points(world, "water"),
	]).toEqual([58, 75]);
});

test("bread and pho together digest side by side", () => {
	const ate = act(
		act(set(fresh, { food: 20 }), eat("banh-mi")),
		eat("pho"),
	);
	const result = advance(ate, SLOW, 15 * MINUTE);
	expect(kinds(result.events)).toEqual(["digested"]);
	expect(Math.ceil(points(result.world, "food"))).toBe(77);
	const [pho] = character(result.world).body.digesting;
	expect(pho).toMatchObject({
		item: "pho",
		elapsed: 18000,
		duration: 24000,
	});
});

test("full counts what is still pending; one hungry stat is enough", () => {
	const ate = act(set(fresh, { food: 75, water: 70 }), eat("banh-mi"));
	expect(errorOf(ate, eat("pho"))).toBe("full");
	expect(errorOf(ate, eat("nuoc-loc"))).toBe("none");
	expect(
		errorOf(
			set(fresh, { food: 100, water: 50 }),
			eat("sua-dau-nanh"),
		),
	).toBe("none");
	expect(errorOf(fresh, eat("bong"))).toBe("unknown-item");
	expect(errorOf(fresh, eat("ghe"))).toBe("not-consumable");
});

test("food keeps digesting in sleep", () => {
	const ate = act(act(set(fresh, { food: 50 }), eat("pho")), {
		kind: "sleep",
	});
	expect(points(wait(ate, 20 * MINUTE), "food")).toBe(85);
});

test("at 0 for everything you can still eat, run and sleep", () => {
	const world = wait(fresh, 86400);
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
	expect(decode(structuredClone(world))).toEqual({ kind: "ok", world });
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
				{ ...na, body: { ...na.body, food: 1.5 } },
			],
		},
		{
			...good,
			characters: [
				{
					...na,
					body: { ...na.body, digesting: [{}] },
				},
			],
		},
	];
	for (const data of [null, "", [], ...broken]) {
		expect(decode(data).kind).toBe("error");
	}
});

test.each([
	[{ clock: { day_minutes: 0 } }, "clock.day_minutes"],
	[{ clock: { start_time: "25:00" } }, "clock.start_time"],
	[{ clock: { day_start: "19:00" } }, "clock.day_start"],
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

const A = { code: "a", name: "A", kind: "food" };
const EAT_A = { code: "a", food: "1", water: "", minutes: "1" };

test("items take their abilities by code, empty points are 0", () => {
	const items = [A, { ...A, code: "b" }];
	const consumables = [{ ...EAT_A, code: "b" }, EAT_A];
	expect(parseItems({ items, consumables })).toEqual({
		kind: "ok",
		value: ["a", "b"].map((code) => ({
			...food(code, "A", { food: 1 }, 1),
		})),
	});
});

test.each([
	["items", [], [], null, "no-items"],
	["items", [{ ...A, code: "A!" }], [], [0, "code"], "item-code"],
	["items", [A, A], [EAT_A], [1, "code"], "duplicate-code"],
	["items", [{ ...A, name: " " }], [], [0, "name"], "text"],
	["items", [{ ...A, kind: "" }], [], [0, "kind"], "one-of"],
	["items", [{ ...A, kind: "gun" }], [], [0, "kind"], "one-of"],
	["items", [A], [], [0, "code"], "no-ability"],
	["consumables", [A], [EAT_A, EAT_A], [1, "code"], "duplicate-code"],
	[
		"consumables",
		[A],
		[EAT_A, { ...EAT_A, code: "b" }],
		[1, "code"],
		"unknown-item",
	],
	...["many", "-1", "1.5", "101", "1e1"].map(
		(bad) =>
			[
				"consumables",
				[A],
				[{ ...EAT_A, food: bad }],
				[0, "food"],
				"integer",
			] as const,
	),
	[
		"consumables",
		[A],
		[{ ...EAT_A, food: "0" }],
		[0, "food"],
		"no-effect",
	],
	[
		"consumables",
		[A],
		[{ ...EAT_A, minutes: "" }],
		[0, "minutes"],
		"integer",
	],
	[
		"consumables",
		[A],
		[{ ...EAT_A, minutes: "0" }],
		[0, "minutes"],
		"integer",
	],
] as const)(
	"bad items in %s %j %j: at %j, %s",
	(table, items, consumables, at, kind) => {
		const cell = at === null ? null : { row: at[0], column: at[1] };
		expect(parseItems({ items, consumables })).toMatchObject({
			kind: "error",
			error: { table, cell, rule: { kind } },
		});
	},
);
