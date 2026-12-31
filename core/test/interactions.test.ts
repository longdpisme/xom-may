import { describe, expect, test } from "vitest";
import {
	advance,
	apply,
	decode,
	INTERACTION_CODES,
	type Interaction,
	parseInteractions,
	surroundings,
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
import { INTERACTION_ROWS, STATS } from "./stats.ts";

const pair = create(fresh, "Mận");
const others: Readonly<Record<Interaction["kind"], Interaction>> = {
	use: { kind: "use", item: "pho", target: 2 },
	touch: { kind: "touch", target: 2 },
	push: { kind: "push", target: 2 },
	hit: { kind: "hit", target: 2, part: "torso" },
	revive: { kind: "revive", target: 2 },
};

const go = (x: number, y: number) => ({ kind: "go", x, y }) as const;
const at = (world: World, id = 1) => {
	const { x, y } = character(world, id).position;
	return [x / 1000, y / 1000];
};
// Teleports: only tests can.
const put = (world: World, x: number, y: number, id = 2): World => ({
	...world,
	characters: world.characters.map((entry) =>
		entry.id === id
			? { ...entry, position: { x: x * 1000, y: y * 1000 } }
			: entry,
	),
});
const setOther = (world: World, blood: number) =>
	act(world, { kind: "set", stat: "blood", points: blood }, 2);

const attempt = (world: World, interaction: Interaction, id = 1) =>
	apply(world, RULES, { kind: "interact", id, interaction });
const error = (world: World, interaction: Interaction, id = 1) => {
	const result = attempt(world, interaction, id);
	return result.kind === "error" ? result.error.kind : "none";
};
const interact = (world: World, interaction: Interaction) => {
	const result = attempt(world, interaction);
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result;
};

describe("moving", () => {
	test("everybody starts at 0, 0, and comes back there", () => {
		expect(at(fresh)).toEqual([0, 0]);
		const away = put(fresh, 5, 5, 1);
		expect(at(act(away, { kind: "reset" }))).toEqual([0, 0]);
		expect(at(wait(set(away, { blood: 40 }), 61))).toEqual([0, 0]);
	});

	test("walks 1.4m a second, stops at the goal", () => {
		const walking = act(fresh, go(-10, 0));
		expect(character(walking).activity).toBe("walk");
		expect(at(wait(walking, 5))[0]).toBeCloseTo(-7, 1);
		const { world, events } = advance(walking, RULES, 20);
		expect(at(world)).toEqual([-10, 0]);
		expect(character(world)).toMatchObject({
			activity: "stand",
			goal: null,
		});
		expect(kinds(events)).toEqual(["arrived"]);
	});

	test("running first goes 5m a second, and may start on the way", () => {
		const running = act(act(fresh, move("run")), go(60, 0));
		expect(at(wait(running, 5))[0]).toBeCloseTo(24.9, 1);
		expect(act(act(fresh, go(60, 0)), move("run"))).toEqual(
			running,
		);
	});

	test("a slow body walks slower: 28 kg of fat", () => {
		const heavy = act(set(fresh, { fat: 28 }), go(60, 0));
		const x = Number(at(wait(heavy, 10))[0]);
		expect(x).toBeGreaterThan(9);
		expect(x).toBeLessThan(12);
	});

	test("out of stamina: walks the rest of the way", () => {
		const tired = act(set(fresh, { stamina: 2 }), move("run"));
		expect(
			character(wait(act(tired, go(60, 0)), 10)),
		).toMatchObject({
			activity: "walk",
			goal: { x: 60_000, y: 0 },
		});
	});

	test("one long wait or many short ones, the same position", () => {
		const start = act(fresh, go(33.33, -11.5));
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
		const world = act(wait(act(fresh, go(10, 6)), 2), command);
		expect(character(world).goal).toBe(null);
		expect(at(wait(world, 5))).toEqual(at(world));
	});

	test("going to where it is now: stops there", () => {
		const walking = wait(act(fresh, go(10, 0)), 5);
		const here = act(walking, go(Number(at(walking)[0]), 0));
		expect(character(here)).toMatchObject({
			activity: "stand",
			goal: null,
		});
		expect(at(wait(here, 5))).toEqual(at(walking));
		const training = act(fresh, move("train"));
		expect(act(training, go(0, 0))).toEqual(training);
	});

	test("fainting on the way stops it", () => {
		const start = act(fresh, go(60, 6));
		const down = wait(set(start, { blood: 55 }), 1);
		expect(character(down).goal).toBe(null);
		expect(errorOf(down, go(1, 1))).toBe("unconscious");
	});

	test("10km each way, no further, and only numbers", () => {
		expect(errorOf(fresh, go(10_000, -10_000))).toBe("none");
		expect(errorOf(fresh, go(10_000.01, 0))).toBe("too-far-out");
		expect(errorOf(fresh, go(0, Number.NaN))).toBe("too-far-out");
	});
});

describe("the same checks for every interaction", () => {
	test.each([
		["use", 1, 0],
		["touch", 1, 0],
		["push", 1, 3],
		["hit", 1.5, 5],
		["revive", 1, 2],
	] as const)("%s reaches %sm and costs %s", (code, range, cost) => {
		const interaction = others[code];
		const ready = code === "revive" ? setOther(pair, 55) : pair;
		expect(
			attempt(put(ready, 0, range + 0.01), interaction),
		).toMatchObject({
			error: {
				kind: "too-far",
				target: "Mận",
				distance: range * 1000 + 10,
				range: range * 1000,
			},
		});
		const near = put(ready, 0, range);
		const { world } = interact(near, interaction);
		expect(points(world, "stamina")).toBe(100 - cost);
		if (cost > 0) {
			const tired = set(near, { stamina: cost - 1 });
			expect(error(tired, interaction)).toBe("no-stamina");
		}
	});

	test.each(INTERACTION_CODES)("%s: who cannot, and to whom", (code) => {
		const interaction = others[code];
		const dead = wait(setOther(pair, 40), 1);
		const missing = { ...interaction, target: 9 } as Interaction;
		const back = { ...interaction, target: 1 } as Interaction;
		expect([
			error(act(pair, { kind: "sleep" }), interaction),
			error(set(pair, { blood: 55 }), interaction),
			error(dead, back, 2),
			error(dead, interaction),
			error(pair, missing),
			error(pair, back),
		]).toEqual([
			"asleep",
			"unconscious",
			"dead",
			"target-dead",
			"unknown-character",
			code === "use" ? "none" : "on-self",
		]);
	});

	test("both are told, the actor first", () => {
		const { events } = interact(pair, others.touch);
		expect(events).toMatchObject([
			{
				name: "Na",
				body: { kind: "did", interaction: "touch" },
			},
			{
				name: "Mận",
				body: { kind: "got", interaction: "touch" },
			},
		]);
	});
});

describe("what each one does", () => {
	test("use: on itself no range, on the other the other eats", () => {
		const alone = interact(put(pair, 500, 0), eat("pho"));
		expect(kinds(alone.events)).toEqual(["used"]);
		const { world, events } = interact(pair, others.use);
		expect(kinds(events)).toEqual(["did", "got", "used"]);
		expect(character(world, 1).body.meals).toEqual([]);
		expect(character(world, 2).body.meals).toMatchObject([
			{ item: "pho" },
		]);
	});

	test("use: nobody feeds a sleeper or an unconscious one", () => {
		const asleep = act(pair, { kind: "sleep" }, 2);
		expect(error(asleep, others.use)).toBe("target-not-awake");
		expect(error(setOther(pair, 55), others.use)).toBe(
			"target-not-awake",
		);
	});

	test("touch changes nothing", () => {
		expect(interact(pair, others.touch).world).toEqual(pair);
	});

	test("push moves the other 1m straight away and wakes it", () => {
		const pushed = (world: World) =>
			at(interact(world, others.push).world, 2);
		expect(pushed(put(pair, 0, -0.5))).toEqual([0, -1.5]);
		expect(pushed(put(pair, 0.6, 0.8))).toEqual([1.2, 1.6]);
		expect(pushed(pair)).toEqual([1, 0]);
		const asleep = act(pair, { kind: "sleep" }, 2);
		const { world } = interact(asleep, others.push);
		expect(character(world, 2).activity).toBe("stand");
	});

	test("push at the edge of the plane stays on it", () => {
		const edge = put(put(pair, 9999.5, 0, 1), 10_000, 0);
		const { world } = interact(edge, others.push);
		expect(at(world, 2)).toEqual([10_000, 0]);
	});

	test("hit wounds the chosen part, harder with more muscle", () => {
		const head = { kind: "hit", target: 2, part: "head" } as const;
		const { world } = interact(pair, head);
		expect(character(world, 2).body.injuries).toMatchObject([
			{ part: "head", bleed: 2 },
		]);
		const strong = interact(set(pair, { muscle: 60 }), head).world;
		expect(character(strong, 2).body.injuries).toMatchObject([
			{ bleed: 4 },
		]);
		const asleep = act(pair, { kind: "sleep" }, 2);
		expect(
			character(interact(asleep, head).world, 2).activity,
		).toBe("stand");
	});

	test("hit: at most 10 injuries, a refused one costs nothing", () => {
		const wounds = Array.from({ length: 10 });
		const full = wounds.reduce<World>(
			(world) => interact(world, others.hit).world,
			pair,
		);
		expect(attempt(full, others.hit)).toEqual({
			kind: "error",
			error: { kind: "too-many-injuries", max: 10 },
		});
	});

	test("too weak from blood loss to push or hit", () => {
		const weak = set(pair, { blood: 65 });
		expect(error(weak, others.push)).toBe("too-weak");
		expect(error(weak, others.hit)).toBe("too-weak");
	});

	test("revive: only an unconscious one, only once", () => {
		expect(error(pair, others.revive)).toBe("not-unconscious");
		const { world } = interact(setOther(pair, 55), others.revive);
		expect(character(world, 2).body.reviving).toBe(true);
		expect(error(world, others.revive)).toBe("already-reviving");
	});
});

test("around: how far everybody is, and what reaches them", () => {
	const world = put(pair, 1.2, 0);
	expect(surroundings(world, character(world), RULES)).toMatchObject({
		people: [{ name: "Mận", distance: 1200, inReach: ["Đánh"] }],
	});
});

describe("loading", () => {
	test("half way there and back the same", () => {
		const world = wait(act(fresh, go(-10, 6)), 3);
		expect(decode(structuredClone(world), STATS)).toEqual({
			kind: "ok",
			world,
		});
	});

	test("a goal while standing, a point off the plane: refused", () => {
		const na = character(fresh);
		for (const broken of [
			{ ...na, goal: { x: 1, y: 1 } },
			{ ...na, position: { x: 0.5, y: 0 } },
			{ ...na, position: { x: 10_000_001, y: 0 } },
			{ ...na, position: null },
		]) {
			const data = { ...fresh, characters: [broken] };
			expect(decode(data, STATS).kind).toBe("error");
		}
	});
});

test.each([
	[{ code: "kick" }, "code", "one-of"],
	[{ code: "touch" }, "code", "duplicate-code"],
	[{ name: "" }, "name", "short-text"],
	[{ range_m: "0" }, "range_m", "decimal"],
	[{ stamina_cost: "x" }, "stamina_cost", "integer"],
	[null, null, "missing-rows"],
] as const)("interactions.csv refused: %o", (cells, column, rule) => {
	const [first, ...rest] = INTERACTION_ROWS;
	const interactions =
		cells === null ? rest : [...rest, { ...first, ...cells }];
	const result = parseInteractions({ interactions });
	expect(result).toMatchObject({ error: { rule: { kind: rule } } });
	const cell = result.kind === "error" ? result.error.cell : null;
	expect(cell?.column ?? null).toBe(column);
});
