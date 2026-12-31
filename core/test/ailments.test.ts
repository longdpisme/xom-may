import { expect, test } from "vitest";
import {
	type Activity,
	addMeal,
	type Body,
	bmiOf,
	conditions,
	type Effect,
	faintOf,
	fatPercentOf,
	gauges,
	type Moment,
	newBody,
	nextLife,
	PARTS_PER_POINT,
	ratingsOf,
	type StatCode,
	setStat,
	step,
} from "../src/health/index.ts";
import { RATINGS, STATS } from "./stats.ts";

const NOON = 12 * 60;
const MINUTE = 1200;
const at = (activity: Activity): Moment => ({
	activity,
	minute: NOON,
	load: 0,
});
const fresh = newBody(STATS);

function live(body: Body, activity: Activity, minutes: number): Body {
	let next = body;
	for (let second = 0; second < minutes * 60; second++) {
		next = step(next, at(activity), 20, STATS).body;
	}
	return next;
}

const points = (body: Body, stat: StatCode) => body[stat] / PARTS_PER_POINT;

function having(values: Partial<Record<StatCode, number>>): Body {
	return Object.entries(values).reduce(
		(body, [stat, value]) =>
			setStat(body, stat as StatCode, value, STATS).body,
		fresh,
	);
}

function use(body: Body, minutes: number, ...effects: Effect[]): Body {
	const item = { code: "test", effects, digestTime: minutes };
	const result = addMeal(body, item, STATS);
	if (result.kind === "full") {
		throw new Error("full");
	}
	return result.body;
}

function perMinute(body: Body, stat: StatCode, activity: Activity = "stand") {
	const found = gauges(body, at(activity), 20, STATS).find(
		(gauge) => gauge.stat === stat,
	);
	return (found?.perMinute ?? 0) / PARTS_PER_POINT;
}

const lifeOf = (body: Body) => nextLife({ kind: "alive" }, body, 0, STATS);

const rating = (body: Body, height = 165) =>
	Object.fromEntries(
		ratingsOf(body, height, 0, STATS, RATINGS).map((view) => [
			view.code,
			view.points,
		]),
	);

test.each([
	["stand", 70],
	["walk", 90],
	["run", 150],
	["sleep", 60],
	["train", 140],
] as const)("the heart settles at its number: %s %i", (activity, beats) => {
	const settled = live(having({ satiety: 100 }), activity, 4);
	expect(points(settled, "heart_rate")).toBeCloseTo(beats, 0);
});

test("a shift moves the heart while the meal lasts, then it calms", () => {
	const shift = {
		stat: "heart_rate",
		mode: "shift",
		amount: 30,
	} as const;
	const drunk = use(fresh, 6, shift);
	const excited = live(drunk, "stand", 5);
	expect(points(excited, "heart_rate")).toBeCloseTo(100, 0);
	const calm = live(excited, "stand", 6);
	expect(points(calm, "heart_rate")).toBeCloseTo(70, 0);
});

test("a heart faster than the activity needs tires the body faster", () => {
	const needed = having({ heart_rate: 150 });
	const racing = having({ heart_rate: 170 });
	expect(perMinute(needed, "stamina", "run")).toBeCloseTo(-60);
	expect(perMinute(racing, "stamina", "run")).toBeCloseTo(-72);
});

test("each point of blood lost adds one beat", () => {
	// An empty stomach makes no new blood.
	const pale = having({ blood: 80, satiety: 0 });
	expect(points(live(pale, "stand", 5), "heart_rate")).toBeCloseTo(90, 0);
});

test("180 beats: dizzy at once, unconscious after 2 minutes", () => {
	const push = {
		stat: "heart_rate",
		mode: "shift",
		amount: 100,
	} as const;
	const start = use(having({ heart_rate: 200 }), 60, push, {
		...push,
		amount: 50,
	});
	expect(conditions(start, STATS)).toContain("dizzy");
	expect(faintOf(live(start, "stand", 1.9), STATS)).toBeNull();
	const fainted = live(start, "stand", 2);
	expect(faintOf(fainted, STATS)).toMatchObject({ cause: "heart" });
	const later = live(fainted, "stand", 4);
	expect(lifeOf(later).kind).toBe("alive");
	expect(lifeOf({ ...later, ...pick(having({ alcohol: 30 })) })).toEqual({
		kind: "dead",
		since: 0,
		cause: "heart",
	});
});

const pick = ({ alcohol }: Body) => ({ alcohol });

test("running warms the body, sick brings a fever and a fast heart", () => {
	const run = live(fresh, "run", 1);
	expect(points(run, "temperature")).toBeGreaterThan(37);
	const sick = live(having({ toxin: 45 }), "stand", 20);
	expect(points(sick, "temperature")).toBeCloseTo(39.5, 1);
	expect(points(sick, "heart_rate")).toBeGreaterThan(80);
	expect(conditions(sick, STATS)).toEqual(
		expect.arrayContaining(["sick", "overheated"]),
	);
});

test("sick: food and water leave the body 4 times as fast", () => {
	const sick = having({ toxin: 20 });
	expect(perMinute(sick, "satiety")).toBeCloseTo(-1.25);
	expect(perMinute(sick, "hydration")).toBeCloseTo(-2);
	expect(perMinute(having({ toxin: 19 }), "satiety")).toBeCloseTo(-0.25);
});

test("toxin: severe costs blood, 70 faints, 95 kills, 1 leaves a minute", () => {
	expect(perMinute(having({ toxin: 50 }), "blood")).toBeCloseTo(-0.5);
	expect(perMinute(having({ toxin: 49 }), "toxin")).toBeCloseTo(-1);
	expect(faintOf(having({ toxin: 69 }), STATS)).toBeNull();
	expect(faintOf(having({ toxin: 70 }), STATS)).toMatchObject({
		cause: "poisoning",
	});
	expect(lifeOf(having({ toxin: 95 }))).toMatchObject({
		cause: "poisoning",
	});
});

test("alcohol: 30 drunk and thirsty, 70 faints, 95 kills", () => {
	const drunk = having({ alcohol: 30 });
	expect(conditions(drunk, STATS)).toEqual(["drunk"]);
	expect(perMinute(drunk, "hydration")).toBeCloseTo(-0.75);
	expect(faintOf(having({ alcohol: 70 }), STATS)).toMatchObject({
		cause: "alcohol",
	});
	expect(lifeOf(having({ alcohol: 95 }))).toMatchObject({
		cause: "alcohol",
	});
});

test("first aid clears alcohol and toxin until neither shows", () => {
	const out = { ...having({ alcohol: 70, toxin: 70 }), reviving: true };
	expect(perMinute(out, "toxin")).toBeCloseTo(-10);
	const during = live(out, "stand", 4.9);
	expect(faintOf(during, STATS)).toEqual({ cause: null, reviving: true });
	const awake = live(out, "stand", 5.2);
	expect(faintOf(awake, STATS)).toBeNull();
	expect(conditions(awake, STATS)).not.toContain("sick");
});

test("first aid fills the stomach but makes no fat", () => {
	const out = { ...having({ alcohol: 75 }), reviving: true };
	const after = live(out, "stand", 5);
	expect(points(after, "satiety")).toBeGreaterThan(99);
	expect(points(after, "fat")).toBe(12);
});

test("dirt grows with work, under 30 smells", () => {
	expect(perMinute(fresh, "hygiene", "run")).toBeCloseTo(-2);
	expect(perMinute(fresh, "hygiene", "stand")).toBeCloseTo(-0.5);
	expect(conditions(having({ hygiene: 29 }), STATS)).toEqual(["smelly"]);
	expect(conditions(having({ hygiene: 30 }), STATS)).toEqual([]);
});

test("cold under 35, overheated from 39", () => {
	expect(conditions(having({ temperature: 34.9 }), STATS)).toEqual([
		"cold",
	]);
	expect(conditions(having({ temperature: 35 }), STATS)).toEqual([]);
	expect(conditions(having({ temperature: 38.9 }), STATS)).toEqual([]);
	expect(conditions(having({ temperature: 39 }), STATS)).toEqual([
		"overheated",
	]);
});

test("a negative effect takes away bit by bit", () => {
	const salty = { stat: "hydration", mode: "add", amount: -10 } as const;
	const after = live(use(fresh, 10, salty), "stand", 5);
	expect(points(after, "hydration")).toBeCloseTo(80 - 2.5 - 5, 1);
});

test("a boost speeds up only what grows, at most twice", () => {
	const boost = (amount: number) =>
		({ stat: "muscle", mode: "boost", amount }) as const;
	const plain = perMinute(fresh, "muscle", "train");
	const eaten = use(fresh, 10, boost(50));
	expect(perMinute(eaten, "muscle", "train")).toBeCloseTo(plain * 1.5);
	const stuffed = use(eaten, 10, boost(90));
	expect(perMinute(stuffed, "muscle", "train")).toBeCloseTo(plain * 2);
	const big = use(having({ muscle: 40 }), 10, boost(50));
	expect(perMinute(big, "muscle")).toBeCloseTo(-0.02);
});

test("full only when nothing it fills has room", () => {
	const add = (stat: StatCode, amount: number): Effect => ({
		stat,
		mode: "add",
		amount,
	});
	const full = having({ satiety: 100 });
	const item = (...effects: Effect[]) => ({
		code: "test",
		effects,
		digestTime: 5,
	});
	const kind = (...effects: Effect[]) =>
		addMeal(full, item(...effects), STATS).kind;
	expect(kind(add("satiety", 10))).toBe("full");
	expect(kind(add("satiety", 10), add("fat", 0.5))).toBe("full");
	expect(kind(add("satiety", 10), add("hydration", 5))).toBe("ok");
	expect(kind(add("satiety", 10), add("alcohol", 5))).toBe("ok");
	expect(kind(add("toxin", -10))).toBe("ok");
});

test("a new body: 60, 50, 55, and shape moves the ratings", () => {
	expect(rating(fresh)).toEqual({
		speed: 60,
		strength: 50,
		endurance: 55,
	});
	const fat = rating(having({ fat: 24 }));
	expect(fat.speed).toBeLessThan(50);
	expect(fat.strength).toBe(50);
	const strong = rating(having({ muscle: 43 }));
	expect(strong.strength).toBe(71);
	expect(strong.speed).toBeGreaterThan(60);
	expect(rating(fresh, 190).speed).toBeGreaterThan(60);
	expect(rating(having({ muscle: 60 })).strength).toBeLessThanOrEqual(99);
});

test("being unwell lowers the ratings, never more than 80%", () => {
	expect(rating(having({ energy: 10 }))).toEqual({
		speed: 48,
		strength: 45,
		endurance: 39,
	});
	const wreck = having({
		satiety: 0,
		energy: 0,
		blood: 80,
		alcohol: 30,
		toxin: 20,
	});
	expect(rating(wreck).speed).toBe(12);
});

test("fat percent and BMI come from height, fat and muscle", () => {
	expect(fatPercentOf(fresh, 165)).toBeCloseTo(19.4, 1);
	expect(bmiOf(fresh, 165)).toBeCloseTo(22.7, 1);
	expect(live(fresh, "stand", 1).racing / MINUTE).toBe(0);
});
