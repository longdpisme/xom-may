import { describe, expect, test } from "vitest";
import {
	advance,
	apply,
	type CharacterCommand,
	conditions,
	createWorld,
	currentGauges,
	decode,
	parseRatings,
	parseStats,
	type Row,
	type Rows,
	type Rules,
	type StatTable,
	type World,
} from "../src/index.ts";
import {
	act,
	character,
	create,
	eat,
	errorOf,
	fresh,
	kinds,
	move,
	points,
	RULES,
	set,
	wait,
} from "./harness.ts";
import { RATING_ROWS, SPACE, STAT_ROWS, STATS, statsFrom } from "./stats.ts";

const MINUTE = 60;

function edit(
	table: StatTable,
	key: string,
	change: Readonly<Record<string, string>>,
): Rows<StatTable> {
	const rows = STAT_ROWS[table].map((row) =>
		`${row.stat ?? ""} ${row.code}`.trim() === key
			? { ...row, ...change }
			: row,
	);
	return { ...STAT_ROWS, [table]: rows };
}

const without = (table: StatTable, code: string): Rows<StatTable> => ({
	...STAT_ROWS,
	[table]: STAT_ROWS[table].filter((row) => row.code !== code),
});
const withRow = (table: StatTable, row: Row): Rows<StatTable> => ({
	...STAT_ROWS,
	[table]: [...STAT_ROWS[table], row],
});

describe("energy", () => {
	test("full, then two game days awake: exhausted", () => {
		const start = set(fresh, { energy: 100 });
		const almost = advance(start, RULES, 90 * MINUTE);
		expect(points(almost.world, "energy")).toBeGreaterThan(0);
		const { world, events } = advance(start, RULES, 96 * MINUTE);
		expect(points(world, "energy")).toBe(0);
		expect(kinds(events)).toContain("empty");
	});

	test("under 20: tired, stamina comes back at half speed", () => {
		const rest = (energy: number) =>
			wait(set(fresh, { energy, stamina: 0 }), MINUTE);
		expect(points(rest(50), "stamina")).toBe(30);
		expect(points(rest(19), "stamina")).toBe(15);
		const shown = (energy: number) =>
			conditions(
				character(set(fresh, { energy })).body,
				STATS,
			);
		expect([shown(20), shown(19), shown(0)]).toEqual([
			[],
			["tired"],
			["exhausted"],
		]);
	});

	test("tired does not slow down sleep itself", () => {
		const slept = wait(
			act(set(fresh, { energy: 0 }), { kind: "sleep" }),
			5 * MINUTE,
		);
		expect(points(slept, "energy")).toBe(15);
	});

	test.each(["run", "train"] as const)(
		"at 0 no %s, and who is at it walks on",
		(to) => {
			const empty = set(fresh, { energy: 0 });
			expect(errorOf(empty, move(to))).toBe("too-tired");
			expect(errorOf(empty, move("walk"))).toBe("none");
			const busy = set(act(fresh, move(to)), { energy: 0 });
			const next = advance(busy, RULES, 1);
			expect(character(next.world).activity).toBe("walk");
			expect(kinds(next.events)).toEqual(["too-tired"]);
		},
	);
});

describe("tuned numbers", () => {
	const rulesFrom = (rows: Rows<StatTable>): Rules => ({
		...RULES,
		stats: statsFrom(rows),
	});
	const run = (world: World, rules: Rules, command: CharacterCommand) =>
		apply(world, rules, { kind: "character", id: 1, command });

	test("start, rate and threshold follow the table", () => {
		const slow = rulesFrom(
			edit("stats", "hydration", {
				start: "60",
				stand: "-0.25",
			}),
		);
		const made = apply(createWorld(), slow, {
			kind: "create",
			name: "Na",
			height: 165,
		});
		if (made.kind === "error") {
			throw new Error(made.error.kind);
		}
		const { world } = advance(made.world, slow, 4 * MINUTE);
		expect(points(world, "hydration")).toBe(59);
		const strict = statsFrom(
			edit("thresholds", "energy tired", { points: "81" }),
		);
		expect(conditions(character(fresh).body, strict)).toEqual([
			"tired",
		]);
	});

	test("another range: full at its max, empty at its min", () => {
		const rules = rulesFrom(
			edit("stats", "satiety", { min: "10", max: "200" }),
		);
		const ate = run(
			set(fresh, { satiety: 100 }),
			rules,
			eat("pho"),
		);
		expect(ate.kind).toBe("ok");
		const low = run(fresh, rules, {
			kind: "set",
			stat: "satiety",
			points: 9,
		});
		expect(low).toMatchObject({
			error: { kind: "bad-points", min: 10, max: 200 },
		});
		const { world } = advance(
			set(fresh, { satiety: 11 }),
			rules,
			60 * MINUTE,
		);
		expect(points(world, "satiety")).toBe(10);
		expect(
			conditions(character(world).body, rules.stats),
		).toContain("hungry");
	});

	test("exhausted is energy at its min, not at 0", () => {
		const rules = rulesFrom(edit("stats", "energy", { min: "10" }));
		const world = set(fresh, { energy: 10 });
		expect(conditions(character(world).body, rules.stats)).toEqual([
			"exhausted",
		]);
		expect(run(world, rules, move("run"))).toMatchObject({
			error: { kind: "too-tired" },
		});
	});

	test("turned off: hidden, still, harmless; set is refused", () => {
		const rules = rulesFrom(
			edit("stats", "blood", { enabled: "no" }),
		);
		const hurt = act(set(fresh, { blood: 55 }), {
			kind: "injure",
			part: "head",
			bleed: 20,
		});
		const loaded = decode(
			structuredClone(hurt),
			rules.stats,
			SPACE,
		);
		if (loaded.kind === "error") {
			throw new Error(loaded.where);
		}
		const { world } = advance(loaded.world, rules, 10 * MINUTE);
		expect(points(world, "blood")).toBe(100);
		expect(character(world).life.kind).toBe("alive");
		const shown = currentGauges(
			character(world),
			world.time,
			rules,
		);
		expect(shown.map(({ stat }) => stat)).not.toContain("blood");
		expect(
			run(world, rules, {
				kind: "set",
				stat: "blood",
				points: 50,
			}),
		).toMatchObject({ error: { kind: "stat-disabled" } });
	});

	test.each([
		"satiety",
		"hydration",
		"energy",
		"stamina",
		"fat",
		"muscle",
	] as const)(
		"%s turned off reads as its start while running",
		(code) => {
			const rules = rulesFrom(
				edit("stats", code, { enabled: "no" }),
			);
			const start = act(fresh, move("run"));
			const { world } = advance(start, rules, 10 * MINUTE);
			const { body, activity } = character(world);
			expect(points(world, code)).toBe(
				rules.stats[code].start,
			);
			expect(conditions(body, rules.stats)).toEqual([]);
			const shown = currentGauges(
				character(world),
				world.time,
				rules,
			);
			expect(shown.map(({ stat }) => stat)).not.toContain(
				code,
			);
			expect(activity).toBe(
				code === "stamina" ? "run" : "walk",
			);
		},
	);

	test("food turned off: a meal has nothing left to fill", () => {
		const rules = rulesFrom(
			edit("stats", "satiety", { enabled: "no" }),
		);
		expect(run(fresh, rules, eat("pho"))).toMatchObject({
			error: { kind: "full" },
		});
	});

	test("a smaller max: a saved value moves down to it", () => {
		const { stats } = rulesFrom(
			edit("stats", "stamina", {
				max: "90",
				start: "90",
				respawn: "90",
			}),
		);
		const loaded = decode(
			structuredClone(create(fresh, "Mận")),
			stats,
			SPACE,
		);
		expect(loaded).toMatchObject({
			world: {
				characters: [
					{ body: { stamina: 90 * 14_400_000 } },
					{},
				],
			},
		});
	});
});

test.each([
	[
		"stats",
		edit("stats", "satiety", { name: " " }),
		"name",
		"short-text",
	],
	[
		"stats",
		edit("stats", "satiety", { enabled: "" }),
		"enabled",
		"one-of",
	],
	[
		"stats",
		edit("stats", "satiety", { unit: "kilo" }),
		"unit",
		"short-text",
	],
	["stats", edit("stats", "satiety", { min: "-1" }), "min", "integer"],
	["stats", edit("stats", "satiety", { max: "9" }), "max", "integer"],
	[
		"stats",
		edit("stats", "satiety", { start: "101" }),
		"start",
		"integer",
	],
	[
		"stats",
		edit("stats", "satiety", { respawn: "x" }),
		"respawn",
		"integer",
	],
	["stats", edit("stats", "satiety", { walk: "" }), "walk", "decimal"],
	["stats", edit("stats", "satiety", { run: "0.125" }), "run", "decimal"],
	["stats", edit("stats", "satiety", { code: "mood" }), "code", "one-of"],
	[
		"stats",
		edit("stats", "hydration", { code: "satiety" }),
		"code",
		"duplicate-code",
	],
	["stats", without("stats", "blood"), null, "missing-rows"],
	[
		"thresholds",
		edit("stats", "energy", { min: "21" }),
		"points",
		"integer",
	],
	[
		"stats",
		edit("stats", "blood", { decimals: "3" }),
		"decimals",
		"integer",
	],
	["stats", edit("stats", "blood", { pull: "-1" }), "pull", "integer"],
	["thresholds", without("thresholds", "tired"), null, "missing-rows"],
	[
		"thresholds",
		withRow("thresholds", {
			stat: "hydration",
			code: "low",
			points: "1",
		}),
		"stat",
		"one-of",
	],
	[
		"thresholds",
		withRow("thresholds", {
			stat: "blood",
			code: "low",
			points: "1",
		}),
		"code",
		"one-of",
	],
	[
		"thresholds",
		withRow("thresholds", {
			stat: "blood",
			code: "dead",
			points: "1",
		}),
		"code",
		"duplicate-code",
	],
	// A new body must not be sick.
	[
		"thresholds",
		edit("stats", "toxin", { start: "20" }),
		"points",
		"integer",
	],
	// Fainting must come before death, and a new body must be awake.
	[
		"thresholds",
		edit("thresholds", "blood dead", { points: "60" }),
		"points",
		"integer",
	],
	[
		"thresholds",
		edit("stats", "blood", { start: "64" }),
		"points",
		"integer",
	],
] as const)(
	"bad %s table: at %#, column %s, %s",
	(table, rows, column, kind) => {
		expect(parseStats(rows)).toMatchObject({
			kind: "error",
			error: {
				table,
				cell: column === null ? null : { column },
				rule: { kind },
			},
		});
	},
);

test.each([
	["code", "luck", "one-of"],
	["code", "strength", "duplicate-code"],
	["name", "", "short-text"],
	["start", "100", "integer"],
	["muscle", "11", "decimal"],
	["fat_percent", "x", "decimal"],
	["height", "", "decimal"],
	["tired", "101", "integer"],
	["sick", "-1", "integer"],
])("a rating with a bad %s, %j, is refused: %s", (column, cell, kind) => {
	const [first = {}, ...rest] = RATING_ROWS.ratings;
	const ratings = [...rest, { ...first, [column]: cell }];
	expect(parseRatings({ ratings })).toMatchObject({
		kind: "error",
		error: {
			table: "ratings",
			cell: { row: 2, column },
			rule: { kind },
		},
	});
});

test("all three ratings must be there", () => {
	const ratings = RATING_ROWS.ratings.slice(1);
	expect(parseRatings({ ratings })).toMatchObject({
		kind: "error",
		error: { rule: { kind: "missing-rows", rows: ["speed"] } },
	});
});
