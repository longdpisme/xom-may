import { describe, expect, test } from "vitest";
import {
	apply,
	decode,
	type Interaction,
	parseInteractions,
	peopleAround,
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
	make,
	move,
	NOTHING_ELSE,
	points,
	RULES,
	ref,
	set,
	settings,
	stock,
	wait,
} from "./harness.ts";
import { INTERACTION_ROWS, INTERACTIONS, STATS } from "./stats.ts";

const pair = create(fresh, "Mận");
const plain = { ...NOTHING_ELSE, target: 2 };
const others = {
	use: { ...plain, code: "use", item: ref("pho") },
	touch: { ...plain, code: "touch" },
	push: { ...plain, code: "push" },
	hit: { ...plain, code: "hit" },
	revive: { ...plain, code: "revive" },
} satisfies Record<string, Interaction>;

const place = (x: number, y: number) => ({ kind: "place", x, y }) as const;
const at = (world: World, id = 1) => {
	const { x, y } = character(world, id).position;
	return [x / 1000, y / 1000];
};
const put = (world: World, x: number, y: number, id = 2) =>
	act(world, place(x, y), id);
const setOther = (world: World, blood: number) =>
	act(world, { kind: "set", stat: "blood", points: blood }, 2);

const attempt = (world: World, interaction: Interaction, id = 1) =>
	apply(stock(world, interaction, id), RULES, {
		kind: "interact",
		id,
		interaction,
	});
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

describe("position", () => {
	test("everybody starts at 0, 0, and comes back there", () => {
		expect(at(fresh)).toEqual([0, 0]);
		const away = act(fresh, place(5, -5.25));
		expect(at(away)).toEqual([5, -5.25]);
		expect(at(act(away, { kind: "reset" }))).toEqual([0, 0]);
		expect(at(wait(set(away, { blood: 40 }), 61))).toEqual([0, 0]);
	});

	test("walking and running leave it where it is", () => {
		const running = wait(act(fresh, move("run")), 5);
		expect(at(running)).toEqual([0, 0]);
		const placed = act(running, place(3, 0));
		expect(character(placed).activity).toBe("run");
	});

	test("10km each way, no further, and only numbers", () => {
		expect(errorOf(fresh, place(10_000, -10_000))).toBe("none");
		expect(errorOf(fresh, place(10_000.01, 0))).toBe("off-plane");
		expect(errorOf(fresh, place(0, Number.NaN))).toBe("off-plane");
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

	const CODES = ["use", "touch", "push", "hit", "revive"] as const;
	test.each(CODES)("%s: who cannot, and to whom", (code) => {
		const interaction = others[code];
		const dead = wait(setOther(pair, 40), 1);
		const missing = { ...interaction, target: 9 };
		const back = { ...interaction, target: 1 };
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

	test("asked wrong: no such code, an item or a part out of place", () => {
		const asked = (cells: Partial<Interaction>) =>
			error(pair, { ...others.touch, ...cells });
		expect(asked({ code: "kick" })).toBe("unknown-interaction");
		expect(asked({ code: "use" })).toBe("needs-item");
		expect(asked({ item: ref("pho") })).toBe("takes-no");
		expect(asked({ part: "head" })).toBe("takes-no");
		expect(asked({ target: null })).toBe("needs-target");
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

describe("what each effect does", () => {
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
		const head = { ...others.hit, part: "head" } as const;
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

describe("with the range check off", () => {
	const TRUSTING = {
		...RULES,
		settings: settings({ checks: { range: false } }),
	};
	const far = put(setOther(pair, 55), 9000, 0);
	const attemptFar = (interaction: Interaction, world = far) =>
		apply(stock(world, interaction), TRUSTING, {
			kind: "interact",
			id: 1,
			interaction,
		});

	test.each(["touch", "push", "hit", "revive"] as const)(
		"%s works from 9km away",
		(code) => {
			expect(error(far, others[code])).toBe("too-far");
			expect(attemptFar(others[code]).kind).toBe("ok");
		},
	);

	test("things on the ground too, the nearest first", () => {
		const dropped = (world: World, x: number) =>
			interact(put(make(world, "dot"), x, 0, 1), {
				...NOTHING_ELSE,
				code: "drop",
				item: ref("dot"),
			}).world;
		const world = put(dropped(dropped(fresh, 9), 50), 0, 0, 1);
		const pickUp = {
			...NOTHING_ELSE,
			code: "pick_up",
			item: ref("dot"),
		};
		expect(error(world, pickUp)).toBe("out-of-reach");
		const result = attemptFar(pickUp, world);
		expect(result).toMatchObject({
			world: {
				things: [
					{ id: 1, place: { kind: "held" } },
					{ id: 2, place: { kind: "ground" } },
				],
			},
		});
	});

	test("the other checks stay", () => {
		const tired = set(far, { stamina: 1 });
		expect(attemptFar(others.hit, tired)).toMatchObject({
			error: { kind: "no-stamina" },
		});
	});

	test("around: everything reaches", () => {
		const [other] = peopleAround(far, character(far), TRUSTING);
		expect(other?.distance).toBe(9_000_000);
		expect(other?.inReach).toEqual(
			INTERACTIONS.map(({ code }) => code),
		);
	});
});

test("around: how far everybody is, and what reaches them", () => {
	const world = put(pair, 1.2, 0);
	expect(peopleAround(world, character(world), RULES)).toMatchObject([
		{ name: "Mận", distance: 1200, inReach: ["hit"] },
	]);
});

describe("loading", () => {
	test("the same position comes back", () => {
		const world = act(fresh, place(-10.01, 6));
		expect(decode(structuredClone(world), STATS)).toEqual({
			kind: "ok",
			world,
		});
	});

	test("a point off the plane: refused", () => {
		const na = character(fresh);
		for (const broken of [
			{ ...na, position: { x: 0.5, y: 0 } },
			{ ...na, position: { x: 10_000_001, y: 0 } },
			{ ...na, position: null },
		]) {
			const data = { ...fresh, characters: [broken] };
			expect(decode(data, STATS).kind).toBe("error");
		}
	});
});

const withRow = (cells: Record<string, string>) =>
	parseInteractions({
		interactions: [
			...INTERACTION_ROWS,
			{ ...INTERACTION_ROWS[1], code: "kick", ...cells },
		],
	});

test("a new line in the table is a new interaction", () => {
	const parsed = withRow({ effect: "injure", amount: "2.5" });
	if (parsed.kind === "error") {
		throw new Error(JSON.stringify(parsed.error));
	}
	const rules = { ...RULES, interactions: parsed.value };
	const interaction = { ...others.hit, code: "kick" };
	expect(
		apply(pair, rules, { kind: "interact", id: 1, interaction }),
	).toMatchObject({
		world: {
			characters: [
				{},
				{ body: { injuries: [{ bleed: 5 }] } },
			],
		},
	});
});

test.each([
	[{ code: "Đá" }, "code", "code"],
	[{ code: "touch" }, "code", "duplicate-code"],
	[{ name: "" }, "name", "short-text"],
	[{ range: "-1" }, "range", "decimal"],
	[{ stamina_cost: "x" }, "stamina_cost", "integer"],
	[{ effect: "fly" }, "effect", "one-of"],
	[{ effect: "push", amount: "" }, "amount", "decimal"],
	[{ effect: "injure", amount: "11" }, "amount", "decimal"],
	[{ effect: "none", amount: "1" }, "amount", "empty"],
	[{ destination: "hand" }, "destination", "empty"],
	[{ effect: "move_item" }, "destination", "one-of"],
	[{ effect: "move_item", amount: "1" }, "amount", "empty"],
] as const)("interactions.csv refused: %o", (cells, column, rule) => {
	expect(withRow(cells)).toMatchObject({
		error: {
			cell: { row: INTERACTION_ROWS.length, column },
			rule: { kind: rule },
		},
	});
});
