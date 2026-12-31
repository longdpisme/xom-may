import { describe, expect, test } from "vitest";
import {
	advance,
	apply,
	type BodyPart,
	type CharacterCommand,
	conditions,
	createWorld,
	faintOf,
	physique,
	type StatCode,
	type World,
	type WorldEvent,
	weightOf,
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
	settings,
	wait,
} from "./harness.ts";
import { STATS } from "./stats.ts";

const MINUTE = 60;
const GAME_HOUR = 2 * MINUTE;

const bar = (world: World, stat: StatCode) => Math.ceil(points(world, stat));
const minutes = (world: World, count: number) => wait(world, count * MINUTE);
// The world starts at 06:00.
const until = (world: World, hour: number) =>
	wait(world, ((hour + 18) % 24) * GAME_HOUR);
const hurt = (bleed: number, part: BodyPart = "head"): CharacterCommand => ({
	kind: "injure",
	part,
	bleed,
});
const bandage = (injury: number): CharacterCommand => ({
	kind: "bandage",
	injury,
});
const SLEEP: CharacterCommand = { kind: "sleep" };
const WAKE: CharacterCommand = { kind: "wake" };
const REVIVE: CharacterCommand = { kind: "revive" };
function lifeOf(world: World) {
	const { life, body } = character(world);
	const faint = faintOf(body, STATS);
	return life.kind === "dead" || faint === null
		? life
		: { kind: "unconscious", cause: faint.cause };
}
const shapeOf = (world: World) => physique(character(world).body, STATS);
const windowOf = (world: World) => character(world).body.rhythm.start / 60;

function eventsOf(world: World, command: CharacterCommand) {
	const result = apply(world, RULES, {
		kind: "character",
		id: 1,
		command,
	});
	return result.kind === "ok"
		? result.events.map(({ body }) => body)
		: [];
}

describe("fat, muscle, training, physique", () => {
	test("new: fat 12 kg, muscle 28 kg, blood 100, average, window from 22:00", () => {
		expect([
			points(fresh, "fat"),
			points(fresh, "muscle"),
			points(fresh, "blood"),
			shapeOf(fresh),
			windowOf(fresh),
		]).toEqual([12, 28, 100, "average", 22]);
	});

	test("satiety over 100 turns into fat, under 100 it does not", () => {
		const full = minutes(
			act(set(fresh, { satiety: 99 }), eat("pho")),
			20,
		);
		// Pho is refused at 100, so 99 lets almost all of it over.
		expect([points(full, "satiety"), bar(full, "fat")]).toEqual([
			100, 14,
		]);
		const half = minutes(
			act(set(fresh, { satiety: 50 }), eat("pho")),
			20,
		);
		expect(points(half, "fat")).toBe(12);
	});

	test("starving burns fat first, then muscle", () => {
		const thin = minutes(set(fresh, { satiety: 0 }), 4);
		expect([points(thin, "fat"), points(thin, "muscle")]).toEqual([
			11.6, 28,
		]);
		const bare = minutes(set(fresh, { satiety: 0, fat: 0 }), 4);
		expect(points(bare, "muscle")).toBe(27.5);
	});

	test("a minute of running: stamina 34 at fat 20 kg, 46 at muscle 38 kg", () => {
		const run = (stats: Partial<Record<StatCode, number>>) =>
			bar(
				minutes(act(set(fresh, stats), move("run")), 1),
				"stamina",
			);
		expect([run({ fat: 20 }), run({ muscle: 38 })]).toEqual([
			34, 46,
		]);
	});

	test("training 2 minutes: half a kilogram of muscle; not without food", () => {
		const train = (world: World) =>
			points(minutes(act(world, move("train")), 2), "muscle");
		expect(train(fresh)).toBe(28.5);
		expect(train(set(fresh, { satiety: 0 }))).toBe(28);
	});

	test("training 4 minutes: standing, out of stamina, refused at 0", () => {
		const start = act(fresh, move("train"));
		const { world, events } = advance(start, RULES, 4 * MINUTE);
		expect(character(world).activity).toBe("stand");
		expect(events.map(({ body }) => body)).toEqual([
			{ kind: "out-of-stamina", to: "stand" },
		]);
		expect(errorOf(set(fresh, { stamina: 0 }), move("train"))).toBe(
			"no-stamina",
		);
	});

	test("physique: muscular at 43 kg, heavy wins, thin under 6 kg of fat; one event", () => {
		const strong = set(fresh, { muscle: 43 });
		expect(shapeOf(strong)).toBe("muscular");
		expect(
			eventsOf(fresh, {
				kind: "set",
				stat: "muscle",
				points: 43,
			}),
		).toEqual([
			{ kind: "stat-set", stat: "muscle", points: 43 },
			{ kind: "physique", to: "muscular" },
		]);
		expect(shapeOf(set(strong, { fat: 24 }))).toBe("heavy");
		expect(shapeOf(set(fresh, { fat: 5 }))).toBe("thin");
		expect(shapeOf(set(fresh, { muscle: 20 }))).toBe("thin");
	});
});

describe("weight", () => {
	const weight = (world: World) =>
		weightOf(character(world).body, character(world).height);

	test("height, fat and muscle add up, a taller one weighs more", () => {
		expect(weight(fresh)).toBeCloseTo(61.78);
		expect(weight(set(fresh, { fat: 22 }))).toBeCloseTo(71.78);
		expect(weight(create(createWorld(), "Na", 180))).toBeCloseTo(
			65.92,
		);
	});

	test.each([139, 201, 165.5])("height %s is refused", (height) => {
		expect(
			apply(createWorld(), RULES, {
				kind: "create",
				name: "Na",
				height,
			}),
		).toMatchObject({
			error: { kind: "bad-height", min: 140, max: 200 },
		});
	});
});

describe("coffee", () => {
	test("fills energy, slowly, also when hydration is full", () => {
		const start = set(fresh, { hydration: 100, energy: 50 });
		const plain = minutes(start, 10);
		const awake = minutes(act(start, eat("ca-phe-sua")), 10);
		expect(
			points(awake, "energy") - points(plain, "energy"),
		).toBeCloseTo(10);
		const full = set(start, { energy: 100 });
		expect(errorOf(full, eat("ca-phe-sua"))).toBe("full");
	});
});

describe("sleep window", () => {
	const night = set(until(fresh, 22), { energy: 50 });

	test("inside: sleeping recovers and standing tires 1.5 times faster", () => {
		expect(bar(minutes(act(night, SLEEP), 4), "energy")).toBe(68);
		expect(bar(minutes(night, 8), "energy")).toBe(40);
	});

	test("outside: as before", () => {
		const day = set(until(fresh, 10), { energy: 50 });
		expect(points(minutes(act(day, SLEEP), 4), "energy")).toBe(62);
	});

	test("muscle 48 kg: 5 minutes in the window give energy 77", () => {
		const strong = act(set(night, { muscle: 48 }), SLEEP);
		expect(bar(minutes(strong, 5), "energy")).toBe(77);
	});

	const slept = (from: number, hours: number) =>
		wait(act(until(fresh, from), SLEEP), hours * GAME_HOUR);

	test("8 hours from 18:00 move the window to 21:00, 3 hours do not", () => {
		const long = slept(18, 8);
		expect(windowOf(act(long, WAKE))).toBe(21);
		expect(eventsOf(long, WAKE)).toEqual([
			{ kind: "activity", from: "sleep", to: "stand" },
			{ kind: "sleep-window", start: 21 * 60 },
		]);
		expect(windowOf(act(slept(18, 3), WAKE))).toBe(22);
	});

	test("the next move comes 20 hours after the last at the earliest", () => {
		const moved = act(slept(18, 8), WAKE);
		const again = (hours: number) => {
			const asleep = act(
				wait(moved, (hours - 4) * GAME_HOUR),
				SLEEP,
			);
			return act(wait(asleep, 4 * GAME_HOUR), WAKE);
		};
		expect(windowOf(again(19))).toBe(21);
		expect(windowOf(again(21))).not.toBe(21);
	});

	test("half a day away: moves later", () => {
		expect(windowOf(act(slept(10, 4), WAKE))).toBe(23);
	});

	test("fainting in sleep: that sleep does not count", () => {
		const asleep = act(until(fresh, 18), SLEEP);
		const bled = set(wait(asleep, 5 * GAME_HOUR), { blood: 55 });
		const fainted = wait(bled, 1);
		expect(lifeOf(fainted).kind).toBe("unconscious");
		expect(character(fainted)).toMatchObject({
			activity: "stand",
			body: { rhythm: { asleepAt: null } },
		});
	});
});

describe("blood", () => {
	test("bleeding 5: 90 after 2 minutes, 85 after 4 bandaged, then healed", () => {
		const bled = minutes(act(fresh, hurt(5)), 2);
		expect(points(bled, "blood")).toBe(90);
		const held = minutes(act(bled, bandage(1)), 4);
		expect(points(held, "blood")).toBe(85);
		const healed = advance(held, RULES, 6 * MINUTE);
		expect(character(healed.world).body.injuries).toEqual([]);
		expect(healed.events.map(({ body }) => body)).toEqual([
			{ kind: "healed", part: "head" },
		]);
		expect(
			minutes(healed.world, 10).characters[0]?.body.blood,
		).toBe(
			(character(healed.world).body.blood ?? 0) +
				10 * 0.1 * 14_400_000,
		);
	});

	test("running at blood 50, 69, 84", () => {
		// Without an injury, blood would rise again at once.
		const at = (blood: number) =>
			set(act(fresh, hurt(1)), { blood });
		expect(lifeOf(wait(at(50), 1)).kind).toBe("unconscious");
		expect(errorOf(at(69), move("run"))).toBe("too-weak");
		expect(errorOf(at(69), move("train"))).toBe("too-weak");
		const ran = wait(act(at(84), move("run")), 20);
		expect(points(ran, "stamina")).toBe(70);
	});

	test.each(["run", "train"] as const)(
		"%s while blood drops under 70: walking",
		(to) => {
			const world = set(act(act(fresh, move(to)), hurt(1)), {
				blood: 69,
			});
			const next = advance(world, RULES, 1);
			expect(character(next.world).activity).toBe("walk");
			expect(kinds(next.events)).toEqual(["too-weak"]);
		},
	);

	test("unknown, bandaged twice, an 11th injury, bad bleeding: refused", () => {
		const one = act(fresh, hurt(5));
		expect(errorOf(one, bandage(2))).toBe("unknown-injury");
		expect(errorOf(act(one, bandage(1)), bandage(1))).toBe(
			"already-bandaged",
		);
		const ten = Array.from({ length: 10 }).reduce<World>(
			(world) => act(world, hurt(1)),
			fresh,
		);
		expect(errorOf(ten, hurt(1))).toBe("too-many-injuries");
		for (const bad of [0, 21, 1.5]) {
			expect(errorOf(fresh, hurt(bad))).toBe("bad-bleed");
		}
	});
});

describe("fainting and death", () => {
	test("nobody helps: unconscious, dead, back a minute later", () => {
		const start = set(act(fresh, hurt(10)), {
			fat: 16,
			muscle: 23,
		});
		const { world, events } = advance(start, RULES, 7 * MINUTE);
		expect(events.map(({ body }) => body)).toEqual([
			{ kind: "fainted", cause: "blood-loss" },
			{ kind: "died", cause: "blood-loss" },
			{ kind: "respawned" },
		]);
		const [, died, respawned] = events;
		expect((respawned?.time ?? 0) - (died?.time ?? 0)).toBe(
			20 * 60,
		);
		expect(character(world)).toMatchObject({
			activity: "stand",
			life: { kind: "alive" },
			body: { injuries: [], meals: [] },
		});
		expect([
			bar(world, "blood"),
			bar(world, "satiety"),
			bar(world, "fat"),
			bar(world, "muscle"),
		]).toEqual([100, 50, 16, 24]);
	});

	test("the dead stand still", () => {
		const dead = wait(set(fresh, { blood: 40 }), 1);
		expect(lifeOf(dead).kind).toBe("dead");
		expect(character(wait(dead, 59))).toEqual(character(dead));
		expect(lifeOf(wait(dead, 60)).kind).toBe("alive");
	});

	test("first aid: awake, standing, blood at least 65", () => {
		const start = set(act(fresh, hurt(20)), { blood: 59 });
		const fainted = wait(start, 1);
		const helped = act(fainted, REVIVE);
		expect(eventsOf(fainted, REVIVE)).toEqual([
			{ kind: "reviving" },
		]);
		expect(errorOf(helped, REVIVE)).toBe("already-reviving");
		let next = advance(helped, RULES, 1);
		while (lifeOf(next.world).kind === "unconscious") {
			next = advance(next.world, RULES, 1);
		}
		expect(kinds(next.events)).toEqual(["came-to"]);
		expect(character(next.world)).toMatchObject({
			activity: "stand",
			life: { kind: "alive" },
		});
		expect(bar(next.world, "blood")).toBe(65);
	});

	test("first aid brings satiety and hydration to 10 first", () => {
		const start = set(fresh, {
			satiety: 0,
			hydration: 0,
			fat: 0,
			muscle: 17,
		});
		const helped = act(wait(start, 1), REVIVE);
		expect(lifeOf(wait(helped, 59)).kind).toBe("unconscious");
		const awake = wait(helped, 60);
		expect(lifeOf(awake).kind).toBe("alive");
		expect([
			points(awake, "satiety"),
			points(awake, "hydration"),
		]).toEqual([10, 10]);
	});

	test("hydration 0: fine for 47 minutes, unconscious at 48, dead at 96", () => {
		const dry = set(fresh, { hydration: 0 });
		expect(lifeOf(minutes(dry, 47)).kind).toBe("alive");
		expect(lifeOf(minutes(dry, 48))).toMatchObject({
			kind: "unconscious",
			cause: "thirst",
		});
		expect(lifeOf(minutes(dry, 96))).toMatchObject({
			kind: "dead",
			cause: "thirst",
		});
		const drank = act(minutes(dry, 40), eat("nuoc-loc"));
		expect(lifeOf(minutes(drank, 48)).kind).toBe("alive");
	});

	test("no food, no fat: unconscious under 18 kg of muscle, dead at 13", () => {
		const start = set(fresh, { satiety: 0, fat: 0, muscle: 17 });
		const fainted = wait(start, 1);
		expect(lifeOf(fainted)).toMatchObject({
			kind: "unconscious",
			cause: "hunger",
		});
		expect(
			lifeOf(wait(set(fainted, { muscle: 13 }), 1)),
		).toMatchObject({ kind: "dead", cause: "hunger" });
	});

	test("blood set under 60 and back: the label follows at once", () => {
		const running = act(fresh, move("run"));
		const set55: CharacterCommand = {
			kind: "set",
			stat: "blood",
			points: 55,
		};
		expect(eventsOf(running, set55).slice(1)).toEqual([
			{ kind: "fainted", cause: "blood-loss" },
		]);
		const fainted = act(running, set55);
		expect(character(fainted)).toMatchObject({
			activity: "stand",
			life: { kind: "alive" },
		});
		const back = eventsOf(fainted, { ...set55, points: 60 });
		expect(back.slice(1)).toEqual([{ kind: "came-to" }]);
	});

	const ORDINARY = [
		eat("pho"),
		move("stand"),
		move("walk"),
		move("run"),
		move("train"),
		SLEEP,
		WAKE,
	];

	test("unconscious: only others can help; dead: nobody can", () => {
		const fainted = act(
			wait(set(fresh, { blood: 55 }), 1),
			hurt(1),
		);
		for (const command of ORDINARY) {
			expect(errorOf(fainted, command)).toBe("unconscious");
		}
		expect(errorOf(fainted, bandage(1))).toBe("none");
		expect(errorOf(fainted, REVIVE)).toBe("none");
		const dead = wait(set(fainted, { blood: 40 }), 1);
		for (const command of [...ORDINARY, bandage(1), REVIVE]) {
			expect(errorOf(dead, command)).toBe("dead");
		}
		expect(errorOf(fresh, REVIVE)).toBe("not-unconscious");
		expect(errorOf(act(fresh, SLEEP), REVIVE)).toBe(
			"not-unconscious",
		);
		for (const world of [fainted, dead]) {
			const reset = act(world, { kind: "reset" });
			expect(character(reset)).toEqual(character(fresh));
		}
	});

	test("every condition that is true shows at the same time", () => {
		const world = set(fresh, {
			satiety: 0,
			hydration: 0,
			energy: 0,
			blood: 84,
		});
		const shown = (next: World) =>
			conditions(character(next).body, STATS);
		expect(shown(world)).toEqual([
			"hungry",
			"thirsty",
			"exhausted",
			"dizzy",
		]);
		expect(shown(set(world, { blood: 69 }))).toContain("weak");
		expect(shown(fresh)).toEqual([]);
	});
});

test("10 game days in one wait equal minute by minute, deaths included", () => {
	const start = act(fresh, hurt(1));
	const once = advance(start, RULES, 480 * MINUTE);
	expect(kinds(once.events)).toContain("respawned");
	let world = start;
	const events: WorldEvent[] = [];
	for (let i = 0; i < 480; i++) {
		const next = advance(world, RULES, MINUTE);
		world = next.world;
		events.push(...next.events);
	}
	expect({ world, events }).toEqual(once);
});

test("1 or 20 ticks a second: under a point apart after an hour", () => {
	const start = act(
		act(set(fresh, { satiety: 90, fat: 18 }), eat("banh-mi")),
		move("run"),
	);
	const slow = wait(start, 60 * MINUTE);
	const fast = advance(
		start,
		{ ...RULES, settings: settings({ tick_rate: 20 }) },
		20 * 60 * MINUTE,
	).world;
	for (const stat of [
		"satiety",
		"hydration",
		"energy",
		"stamina",
		"fat",
	] as const) {
		expect(
			Math.abs(points(slow, stat) - points(fast, stat)),
		).toBeLessThan(1);
	}
});
