import { describe, expect, test } from "vitest";
import {
	advance,
	apply,
	type Command,
	decode,
	parseSpace,
	type Rows,
	type SpaceTable,
	surroundings,
	type World,
} from "../src/index.ts";
import {
	act,
	character,
	create,
	errorOf,
	fresh,
	kinds,
	move,
	points,
	RULES,
	set,
	wait,
} from "./harness.ts";
import { SPACE, SPACE_ROWS, STATS } from "./stats.ts";

const pair = create(fresh, "Mận");
const HIT = { kind: "hit", part: "torso" } as const;
const REVIVE = { kind: "revive" } as const;

const go = (x: number, y: number) => ({ kind: "go", x, y }) as const;
const at = (world: World, id = 1) => {
	const { place, x, y } = character(world, id).position;
	return [place, x / 1000, y / 1000];
};
// Teleports: only tests can.
const put = (world: World, id: number, x: number, y: number): World => ({
	...world,
	characters: world.characters.map((entry) =>
		entry.id === id
			? {
					...entry,
					position: {
						...entry.position,
						x: x * 1000,
						y: y * 1000,
					},
				}
			: entry,
	),
});
const between = (
	world: World,
	action: Extract<Command, { kind: "interact" }>["action"],
	id = 1,
	target = 2,
) => apply(world, RULES, { kind: "interact", id, target, action });
const enter = (place: string) => ({ kind: "enter", place }) as const;
const inPlace = (world: World, place: string, x: number, y: number): World => ({
	...world,
	characters: world.characters.map((entry) => ({
		...entry,
		position: { place, x: x * 1000, y: y * 1000 },
	})),
});
const street = inPlace(fresh, "street", 0, 6);

describe("moving", () => {
	test("a new character stands in the middle of home", () => {
		expect(at(fresh)).toEqual(["home", 4, 3]);
	});

	test("walks 1.4m a second, stops at the goal", () => {
		const walking = act(street, go(10, 6));
		expect(character(walking).activity).toBe("walk");
		const [, x] = at(wait(walking, 5));
		expect(x).toBeCloseTo(7, 1);
		const { world, events } = advance(walking, RULES, 20);
		expect(at(world)).toEqual(["street", 10, 6]);
		expect(character(world)).toMatchObject({
			activity: "stand",
			goal: null,
		});
		expect(kinds(events)).toEqual(["arrived"]);
	});

	test("running first goes 5m a second, and may start on the way", () => {
		const running = act(act(street, move("run")), go(60, 6));
		expect(at(wait(running, 5))[1]).toBeCloseTo(24.9, 1);
		const late = act(act(street, go(60, 6)), move("run"));
		expect(late).toEqual({ ...late, ...running });
	});

	test("a slow body walks slower: 28 kg of fat", () => {
		const heavy = act(set(street, { fat: 28 }), go(60, 6));
		const x = Number(at(wait(heavy, 10))[1]);
		expect(x).toBeGreaterThan(9);
		expect(x).toBeLessThan(12);
	});

	test("out of stamina: walks the rest of the way", () => {
		const world = set(street, { stamina: 2 });
		const start = act(act(world, move("run")), go(60, 6));
		const later = wait(start, 10);
		expect(character(later)).toMatchObject({
			activity: "walk",
			goal: { x: 60_000, y: 6000 },
		});
	});

	test("one long wait or many short ones, the same position", () => {
		const start = act(street, go(33.33, 11.5));
		let world = start;
		for (let i = 0; i < 9; i++) {
			world = wait(world, 1);
		}
		expect(world).toEqual(wait(start, 9));
	});

	test.each([
		["stand", move("stand")],
		["train", move("train")],
		["sleep", { kind: "sleep" } as const],
		["reset", { kind: "reset" } as const],
	])("%s on the way: stays there, no goal", (_, command) => {
		const world = act(wait(act(street, go(10, 6)), 2), command);
		expect(character(world).goal).toBe(null);
		expect(at(wait(world, 5))).toEqual(at(world));
	});

	test("fainting on the way stops it", () => {
		const start = act(street, go(60, 6));
		const down = wait(set(start, { blood: 55 }), 1);
		expect(character(down).goal).toBe(null);
		expect(errorOf(down, go(1, 1))).toBe("unconscious");
	});

	test.each([
		[-0.01, 3],
		[8.01, 3],
		[4, 6.01],
		[Number.NaN, 3],
	])("a point outside is refused: %s, %s", (x, y) => {
		expect(errorOf(fresh, go(x, y))).toBe("outside");
	});

	test("the corners are inside, asleep cannot go", () => {
		expect(errorOf(fresh, go(0, 0))).toBe("none");
		expect(errorOf(fresh, go(8, 6))).toBe("none");
		expect(errorOf(act(fresh, { kind: "sleep" }), go(1, 1))).toBe(
			"asleep",
		);
	});
});

describe("doors", () => {
	test("within 1.5m it opens, and leads to the door behind it", () => {
		expect(errorOf(put(fresh, 1, 4, 4.49), enter("street"))).toBe(
			"too-far",
		);
		const world = act(put(fresh, 1, 4, 4.5), enter("street"));
		expect(at(world)).toEqual(["street", 5, 0]);
		expect(at(act(world, enter("home")))).toEqual(["home", 4, 6]);
	});

	test("no door, no such place", () => {
		expect(errorOf(fresh, enter("market"))).toBe("no-door");
		expect(errorOf(fresh, enter("moon"))).toBe("unknown-place");
	});
});

describe("between two people", () => {
	test("a hit reaches 1.5m, not further", () => {
		expect(between(put(pair, 2, 5.5, 3), HIT).kind).toBe("ok");
		expect(between(put(pair, 2, 5.51, 3), HIT)).toMatchObject({
			error: {
				kind: "too-far",
				target: "Mận",
				distance: 1510,
				range: 1500,
			},
		});
	});

	test("a hit costs 10 stamina and wounds the other", () => {
		const result = between(pair, { kind: "hit", part: "head" });
		if (result.kind === "error") {
			throw new Error(result.error.kind);
		}
		expect(points(result.world, "stamina")).toBe(90);
		expect(character(result.world, 2).body.injuries).toMatchObject([
			{ part: "head", bleed: 2 },
		]);
		expect(kinds(result.events)).toEqual([
			"hit",
			"hit-by",
			"injured",
		]);
	});

	test("a stronger body hits harder", () => {
		const result = between(set(pair, { muscle: 60 }), HIT);
		expect(result).toMatchObject({
			world: {
				characters: [
					{},
					{ body: { injuries: [{ bleed: 4 }] } },
				],
			},
		});
	});

	test("a hit wakes the sleeper", () => {
		const asleep = act(pair, { kind: "sleep" }, 2);
		const result = between(asleep, HIT);
		expect(result).toMatchObject({
			world: { characters: [{}, { activity: "stand" }] },
		});
	});

	test("reviving reaches 1m, and works like before", () => {
		expect(between(pair, REVIVE)).toMatchObject({
			error: { kind: "not-unconscious" },
		});
		const fainted = act(
			pair,
			{ kind: "set", stat: "blood", points: 55 },
			2,
		);
		expect(between(put(fainted, 2, 5.01, 3), REVIVE)).toMatchObject(
			{ error: { kind: "too-far" } },
		);
		const result = between(put(fainted, 2, 5, 3), REVIVE);
		expect(result).toMatchObject({
			world: {
				characters: [{}, { body: { reviving: true } }],
			},
		});
	});

	test("who cannot: self, elsewhere, asleep, faint, dead, tired", () => {
		const error = (world: World, id = 1, target = 2) => {
			const result = between(world, HIT, id, target);
			return result.kind === "error"
				? result.error.kind
				: "none";
		};
		const elsewhere = act(put(pair, 1, 4, 6), enter("street"));
		const dead = wait(
			act(
				pair,
				{ kind: "set", stat: "blood", points: 40 },
				2,
			),
			1,
		);
		expect([
			error(pair, 1, 1),
			error(pair, 1, 9),
			error(elsewhere),
			error(act(pair, { kind: "sleep" })),
			error(set(pair, { blood: 55 })),
			error(dead),
			error(dead, 2, 1),
			error(set(pair, { stamina: 9 })),
			error(set(pair, { blood: 65 })),
		]).toEqual([
			"on-self",
			"unknown-character",
			"other-place",
			"asleep",
			"unconscious",
			"target-dead",
			"dead",
			"no-stamina",
			"too-weak",
		]);
	});
});

test("the dead come back in the middle of the hospital gate", () => {
	const world = wait(set(fresh, { blood: 40 }), 61);
	expect(at(world)).toEqual(["hospital", 10, 6]);
});

test("around: people and doors of this place, and what is in reach", () => {
	const around = surroundings(
		put(pair, 2, 5.2, 3),
		character(pair),
		RULES,
	);
	expect(around).toMatchObject({
		people: [{ name: "Mận", distance: 1200, inReach: ["Đánh"] }],
		doors: [{ to: "street", distance: 3000, inReach: [] }],
	});
});

describe("loading", () => {
	const load = (world: World, space = SPACE) =>
		decode(structuredClone(world), STATS, space);

	test("half way there and back the same", () => {
		const world = wait(act(street, go(10, 6)), 3);
		expect(load(world)).toEqual({ kind: "ok", world });
	});

	test("a place that is gone: at the start. A smaller one: inside", () => {
		const world = act(street, go(60, 12));
		const without = {
			...SPACE,
			places: SPACE.places.filter(
				({ code }) => code !== "street",
			),
		};
		expect(load(world, without)).toMatchObject({
			world: {
				characters: [
					{
						position: { place: "home" },
						goal: null,
					},
				],
			},
		});
		const small = {
			...SPACE,
			places: SPACE.places.map((place) => ({
				...place,
				width: 5000,
				height: 5000,
			})),
		};
		expect(load(world, small)).toMatchObject({
			world: {
				characters: [
					{
						position: { x: 0, y: 5000 },
						goal: { x: 5000, y: 5000 },
					},
				],
			},
		});
	});

	test("a goal while standing, a negative x: refused", () => {
		const na = character(fresh);
		const { position } = na;
		for (const broken of [
			{ ...na, goal: { x: 1, y: 1 } },
			{ ...na, position: { ...position, x: -1 } },
			{ ...na, position: null },
		]) {
			const data = { ...fresh, characters: [broken] };
			expect(decode(data, STATS, SPACE).kind).toBe("error");
		}
	});
});

const edit = (
	table: SpaceTable,
	row: number,
	cells: Record<string, string>,
): Rows<SpaceTable> => ({
	...SPACE_ROWS,
	[table]: SPACE_ROWS[table].map((entry, index) =>
		index === row ? { ...entry, ...cells } : entry,
	),
});
const drop = (table: SpaceTable, row: number): Rows<SpaceTable> => ({
	...SPACE_ROWS,
	[table]: SPACE_ROWS[table].filter((_, index) => index !== row),
});

test.each([
	["places", edit("places", 0, { code: "Nhà" }), "code", "code"],
	[
		"places",
		edit("places", 1, { code: "home" }),
		"code",
		"duplicate-code",
	],
	["places", edit("places", 0, { name: "" }), "name", "short-text"],
	["places", edit("places", 1, { role: "end" }), "role", "one-of"],
	["places", edit("places", 1, { role: "start" }), null, "one-role"],
	["places", edit("places", 5, { role: "" }), null, "one-role"],
	["places", edit("places", 0, { width: "1" }), "width", "decimal"],
	["doors", edit("doors", 0, { place: "moon" }), "place", "one-of"],
	["doors", edit("doors", 0, { to: "home" }), "to", "one-of"],
	["doors", edit("doors", 0, { x: "8.1" }), "x", "decimal"],
	["doors", edit("doors", 0, { y: "-1" }), "y", "decimal"],
	["doors", drop("doors", 1), "to", "one-way-door"],
	["gaits", edit("gaits", 0, { code: "fly" }), "code", "one-of"],
	["gaits", edit("gaits", 0, { fastest: "0.5" }), "fastest", "decimal"],
	["gaits", drop("gaits", 1), null, "missing-rows"],
	["actions", edit("actions", 0, { range: "0" }), "range", "decimal"],
	["actions", edit("actions", 0, { stamina: "x" }), "stamina", "integer"],
	["actions", drop("actions", 0), null, "missing-rows"],
] as const)("%s refused, case %#: %s", (table, rows, column, rule) => {
	const result = parseSpace(rows);
	expect(result).toMatchObject({
		error: { table, rule: { kind: rule } },
	});
	const cell = result.kind === "error" ? result.error.cell : null;
	expect(cell?.column ?? null).toBe(column);
});
