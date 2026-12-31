import { describe, expect, test } from "vitest";
import {
	advance,
	apply,
	currentGauges,
	currentLoad,
	decode,
	type Interaction,
	ratingsOf,
	type Turn,
	type World,
} from "../src/index.ts";
import { cellsOf } from "../src/items/index.ts";
import {
	act,
	character,
	create,
	fresh,
	make,
	NOTHING_ELSE,
	RULES,
	ref,
	set,
	wait,
} from "./harness.ts";

const pair = create(fresh, "Mận");
type Extra = Partial<Interaction>;
const doing = (code: string, name: string, extra: Extra = {}) => ({
	...NOTHING_ELSE,
	code,
	item: ref(name),
	...extra,
});
const attempt = (world: World, interaction: Interaction, id = 1) =>
	apply(world, RULES, { kind: "interact", id, interaction });
const error = (world: World, interaction: Interaction, id = 1) => {
	const result = attempt(world, interaction, id);
	return result.kind === "error" ? result.error.kind : "none";
};
const go = (world: World, interaction: Interaction, id = 1): World => {
	const result = attempt(world, interaction, id);
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
};
const made = (world: World, ...codes: string[]): World =>
	codes.reduce((next, code) => {
		const command = {
			kind: "create-item",
			id: 1,
			item: code,
		} as const;
		const result = apply(next, RULES, command);
		if (result.kind === "error") {
			throw new Error(result.error.kind);
		}
		return result.world;
	}, world);
const placeOf = (world: World, id: number) =>
	world.things.find((thing) => thing.id === id)?.place;
const put = (name: string, into: string, extra: Extra = {}) =>
	doing("put", name, { into: ref(into), ...extra });
const at = (x: number, y: number, turn: Turn = 0) => ({
	at: { x, y },
	turn,
});
const held = (by: number) => ({ kind: "held", by });

test.each([
	[0, ["0,0", "1,0", "0,1"]],
	[90, ["0,0", "1,0", "1,1"]],
	[180, ["1,0", "0,1", "1,1"]],
	[270, ["0,0", "0,1", "1,1"]],
] as const)("an L turned by %s fills other cells", (turn, cells) => {
	const filled = cellsOf("##/#.", turn).map(({ x, y }) => `${x},${y}`);
	expect(filled.sort()).toEqual([...cells].sort());
});

describe("making", () => {
	test("in hand, the third on the ground at the feet", () => {
		const world = made(fresh, "ell", "tee", "dot");
		expect(world.things.map(({ place }) => place)).toEqual([
			held(1),
			held(1),
			{ kind: "ground", at: { x: 0, y: 0 } },
		]);
	});

	test("too heavy to hold: on the ground", () => {
		const world = made(fresh, "rock", "rock");
		expect(placeOf(world, 2)?.kind).toBe("ground");
	});

	test("unknown, or more than the world holds", () => {
		const result = (world: World, code: string) =>
			apply(world, RULES, {
				kind: "create-item",
				id: 1,
				item: code,
			});
		expect(result(fresh, "bong")).toMatchObject({
			error: { kind: "unknown-item" },
		});
		const thing = {
			item: "dot",
			place: { kind: "held", by: 1 },
		} as const;
		const things = Array.from({ length: 1000 }, (_, id) => ({
			...thing,
			id: id + 1,
		}));
		expect(result({ ...fresh, things }, "dot")).toMatchObject({
			error: { kind: "too-many-items", max: 1000 },
		});
	});
});

describe("packing", () => {
	const ready = made(fresh, "bag", "ell", "tee", "dot");

	test("an L and a T lock into each other", () => {
		const one = go(ready, put("ell", "bag", at(0, 0)));
		// ##.   the T upside down leaves no hole but the corner
		// #t.
		// ttt
		const two = go(one, put("tee", "bag", at(0, 1, 180)));
		expect(placeOf(two, 3)).toEqual({
			kind: "inside",
			container: 1,
			at: { x: 0, y: 1 },
			turn: 180,
		});
		expect(error(one, put("tee", "bag", at(0, 1)))).toBe("no-room");
		expect(error(two, put("dot", "bag", at(1, 1)))).toBe("no-room");
		expect(error(two, put("dot", "bag", at(2, 1)))).toBe("none");
	});

	test("no part may stick out", () => {
		expect(error(ready, put("ell", "bag", at(2, 0)))).toBe(
			"no-room",
		);
		expect(error(ready, put("ell", "bag", at(0, 2)))).toBe(
			"no-room",
		);
	});

	test("with no cell given: the first that fits, turned if it must", () => {
		const one = go(ready, put("ell", "bag"));
		expect(placeOf(one, 2)).toMatchObject(at(0, 0));
		const two = go(one, put("tee", "bag"));
		expect(placeOf(two, 3)).toMatchObject(at(1, 0, 90));
	});

	test("moved inside the same bag, its own cells do not block it", () => {
		const one = go(ready, put("tee", "bag", at(0, 0)));
		const two = go(one, put("tee", "bag", at(0, 1)));
		expect(placeOf(two, 3)).toMatchObject(at(0, 1));
	});

	test("asked wrong", () => {
		expect([
			error(ready, doing("put", "ell")),
			error(ready, put("ell", "tee")),
			error(ready, put("bag", "bag")),
			error(ready, put("bong", "bag")),
			error(ready, put("ell:9", "bag")),
			error(
				ready,
				doing("take", "ell", { into: ref("bag") }),
			),
			error(ready, doing("take", "ell", { turn: 90 })),
			error(ready, { ...doing("put", "ell"), item: null }),
		]).toEqual([
			"needs-into",
			"not-container",
			"inside-itself",
			"unknown-item",
			"out-of-reach",
			"takes-no",
			"takes-no",
			"needs-item",
		]);
	});

	test("a bag in a bag: never in itself, and its load counts", () => {
		const bags = made(fresh, "bag", "pouch", "brick", "brick");
		const nested = go(bags, put("pouch", "bag"));
		expect(error(nested, put("bag", "pouch"))).toBe(
			"inside-itself",
		);
		const full = go(nested, put("brick:3", "pouch"));
		expect(attempt(full, put("brick:4", "pouch"))).toMatchObject({
			error: { kind: "too-heavy-inside", total: 3, max: 2 },
		});
	});
});

describe("hands", () => {
	test("two things at most, whatever is in the bag", () => {
		const world = made(fresh, "ell", "tee", "dot");
		expect(error(world, doing("pick_up", "dot"))).toBe(
			"hands-full",
		);
		const free = go(world, doing("drop", "ell"));
		expect(placeOf(go(free, doing("pick_up", "dot")), 3)).toEqual(
			held(1),
		);
	});

	test("take: out of the bag, back into the hand", () => {
		const world = made(fresh, "bag", "ell");
		const packed = go(world, put("ell", "bag"));
		expect(go(packed, doing("take", "ell")).things).toEqual(
			world.things,
		);
	});

	test("the ground: 1m, no further, the nearest first", () => {
		const place = (x: number) =>
			({ kind: "place", x, y: 0 }) as const;
		const near = go(made(fresh, "dot"), doing("drop", "dot"));
		const away = act(near, place(1.6));
		expect(error(away, doing("pick_up", "dot"))).toBe(
			"out-of-reach",
		);
		const two = act(
			go(made(away, "dot"), doing("drop", "dot")),
			place(0.9),
		);
		const picked = go(two, doing("pick_up", "dot"));
		expect(placeOf(picked, 2)).toEqual(held(1));
		expect(placeOf(go(two, doing("pick_up", "dot:1")), 1)).toEqual(
			held(1),
		);
	});

	test("too heavy for the arms: strength in kg, bags included", () => {
		const world = go(
			made(fresh, "bag", "rock", "rock"),
			put("rock", "bag"),
		);
		expect(
			attempt(world, doing("pick_up", "rock:3")),
		).toMatchObject({
			error: {
				kind: "too-heavy",
				person: "Na",
				total: 61,
				max: 50,
			},
		});
		expect(error(world, doing("take", "rock:2"))).toBe("none");
	});
});

describe("two people", () => {
	const world = made(pair, "bag", "ell");
	const give = doing("give", "ell", { target: 2 });
	const take = doing("take", "ell", { target: 1 });

	test("give: into the hand of the other, both are told", () => {
		const result = attempt(world, give);
		expect(result).toMatchObject({
			events: [
				{ body: { kind: "did", item: "ell", to: 2 } },
				{ body: { kind: "got", item: "ell", from: 1 } },
			],
		});
		expect(placeOf(go(world, give), 2)).toEqual(held(2));
		expect(error(world, { ...give, target: null })).toBe(
			"needs-target",
		);
		const asleep = act(world, { kind: "sleep" }, 2);
		expect(error(asleep, give)).toBe("target-not-awake");
	});

	test("take from the other: awake, asleep, unconscious or dead", () => {
		const packed = go(world, put("ell", "bag"));
		expect(attempt(packed, take, 2)).toMatchObject({
			events: [
				{
					name: "Mận",
					body: { kind: "did", item: "ell" },
				},
				{
					name: "Na",
					body: { kind: "got", item: "ell" },
				},
			],
		});
		expect(placeOf(go(packed, take, 2), 2)).toEqual(held(2));
		const far = act(packed, { kind: "place", x: 1.01, y: 0 });
		expect(error(far, take, 2)).toBe("too-far");
		const asleep = act(packed, { kind: "sleep" });
		expect(placeOf(go(asleep, take, 2), 2)).toEqual(held(2));
		const down = set(packed, { blood: 55 });
		expect(placeOf(go(down, take, 2), 2)).toEqual(held(2));
		const dead = wait(set(packed, { blood: 40 }), 1);
		expect(placeOf(go(dead, take, 2), 2)).toEqual(held(2));
	});

	test("what somebody else holds is not lying around", () => {
		expect(error(world, doing("pick_up", "ell"), 2)).toBe(
			"out-of-reach",
		);
	});

	test("food is used up, from the bag or the ground too", () => {
		const meal = go(
			make(made(fresh, "bag"), "pho"),
			put("pho", "bag"),
		);
		const eaten = go(meal, doing("use", "pho"));
		expect(eaten.things).toHaveLength(1);
		expect(error(eaten, doing("use", "pho"))).toBe("out-of-reach");
		expect(error(eaten, doing("use", "bag"))).toBe("not-usable");
		const lying = go(make(pair, "pho"), doing("drop", "pho"));
		const fed = go(lying, doing("use", "pho", { target: 2 }));
		expect(fed.things).toEqual([]);
		expect(character(fed, 2).body.meals).toHaveLength(1);
	});
});

test("alone: one line about the thing and the bag", () => {
	const world = made(fresh, "bag", "ell");
	expect(attempt(world, put("ell", "bag"))).toMatchObject({
		events: [{ body: { kind: "did", item: "ell", into: "bag" } }],
	});
});

test("death: things stay on the body for a minute, then on that ground", () => {
	const away = act(made(fresh, "bag", "ell"), {
		kind: "place",
		x: 7,
		y: 0,
	});
	const packed = go(away, put("ell", "bag"));
	const dying = set(packed, { blood: 40 });
	const later = (seconds: number) => advance(dying, RULES, seconds).world;
	expect(placeOf(later(59), 1)).toEqual(held(1));
	const back = later(62);
	expect(character(back).position).toEqual({ x: 0, y: 0 });
	expect(placeOf(back, 1)).toEqual({
		kind: "ground",
		at: { x: 7000, y: 0 },
	});
	expect(placeOf(back, 2)?.kind).toBe("inside");
});

describe("a load", () => {
	const loaded = made(fresh, "rock");
	const perMinute = (world: World, stat: string) =>
		currentGauges(world, RULES, character(world)).find(
			(gauge) => gauge.stat === stat,
		)?.perMinute ?? 0;

	test("30kg of 50kg is 60 percent, 0 when asleep", () => {
		const load = (world: World) =>
			currentLoad(world, RULES, character(world));
		expect(load(loaded)).toBe(60);
		expect(load(fresh)).toBe(0);
		expect(load(act(loaded, { kind: "sleep" }))).toBe(0);
	});

	test("running tires 1.5 times faster, energy too", () => {
		const run = { kind: "move", to: "run" } as const;
		const light = act(fresh, run);
		const heavy = act(loaded, run);
		for (const stat of ["stamina", "energy"]) {
			expect(
				perMinute(heavy, stat) / perMinute(light, stat),
			).toBeCloseTo(1.5, 3);
		}
	});

	test("standing: stamina comes back at half, the heart beats faster", () => {
		const tired = { stamina: 50 };
		const light = perMinute(set(fresh, tired), "stamina");
		expect(
			perMinute(set(loaded, tired), "stamina") / light,
		).toBeCloseTo(0.5, 3);
		const { world } = advance(loaded, RULES, 600);
		const beats = character(world).body.heart_rate / 14_400_000;
		expect(Math.round(beats)).toBe(100);
	});

	test("slower, but as strong", () => {
		const { body, height } = character(fresh);
		const views = (load: number) =>
			ratingsOf(
				body,
				height,
				load,
				RULES.stats,
				RULES.ratings,
			);
		const [speed, strength] = views(100);
		const [free, strong] = views(0);
		expect(speed?.points).toBe(Math.round((free?.points ?? 0) / 2));
		expect(strength?.points).toBe(strong?.points);
	});
});

describe("loading a save", () => {
	const world = go(made(pair, "bag", "ell", "dot"), put("ell", "bag"));

	test("things come back as they were", () => {
		expect(decode(structuredClone(world), RULES.stats)).toEqual({
			kind: "ok",
			world,
		});
	});

	const inside = (container: number) => ({
		kind: "inside",
		container,
		...at(0, 0),
	});
	test.each([
		["nobody holds it", 0, held(9)],
		["no such container", 1, inside(9)],
		["inside itself", 0, inside(1)],
		["two inside each other", 0, inside(2)],
		["off the plane", 0, { kind: "ground", at: { x: 1e9, y: 0 } }],
		["an odd turn", 1, { ...inside(1), turn: 45 }],
		["an unknown place", 0, { kind: "sky" }],
	])("%s: refused", (_, index, place) => {
		const things = world.things.map((thing, position) =>
			position === index ? { ...thing, place } : thing,
		);
		expect(decode({ ...world, things }, RULES.stats).kind).toBe(
			"error",
		);
	});

	test("two with one id: refused", () => {
		const things = [...world.things, ...world.things.slice(0, 1)];
		expect(decode({ ...world, things }, RULES.stats)).toEqual({
			kind: "error",
			where: "things[3]",
		});
	});
});
