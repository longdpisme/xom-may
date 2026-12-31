import { expect, test } from "vitest";
import {
	type Activity,
	addMeal,
	type Body,
	gauges,
	type Moment,
	newBody,
	PARTS_PER_POINT,
	type StatCode,
	setStat,
	step,
} from "../src/health/index.ts";
import { STATS } from "./stats.ts";

const UNITS = 20;

// Noon: outside the sleep window.
const at = (activity: Activity): Moment => ({
	activity,
	minute: 12 * 60,
	load: 0,
});

function live(
	body: Body,
	activity: Activity,
	seconds: number,
	units = UNITS,
): Body {
	let next = body;
	for (let i = 0; i < (seconds * 20) / units; i++) {
		next = step(next, at(activity), units, STATS).body;
	}
	return next;
}

function points(body: Body, stat: StatCode): number {
	return body[stat] / PARTS_PER_POINT;
}

function eat(body: Body, satiety: number, minutes: number): Body {
	const result = addMeal(
		body,
		{
			code: "test",
			effects: [
				{
					stat: "satiety",
					mode: "add",
					amount: satiety,
				},
			],
			digestTime: minutes,
		},
		STATS,
	);
	if (result.kind === "full") {
		throw new Error("full");
	}
	return result.body;
}

test("standing 20 minutes from new: food 75, water 70, energy 62", () => {
	const body = live(newBody(STATS), "stand", 1200);
	expect([
		points(body, "satiety"),
		points(body, "hydration"),
		points(body, "energy"),
	]).toEqual([75, 70, 62]);
});

test("sleeping from energy 50: 56 after 2 minutes, 62 after 4", () => {
	const tired = setStat(newBody(STATS), "energy", 50, STATS).body;
	expect(points(live(tired, "sleep", 120), "energy")).toBe(56);
	expect(points(live(tired, "sleep", 240), "energy")).toBe(62);
});

test("sleeping 10 minutes from energy 50: energy 80, food -2.5, water -5", () => {
	const body = live(
		setStat(newBody(STATS), "energy", 50, STATS).body,
		"sleep",
		600,
	);
	expect([
		points(body, "energy"),
		points(body, "satiety"),
		points(body, "hydration"),
	]).toEqual([80, 77.5, 75]);
});

test("sleeping at energy 100 stays at 100", () => {
	const body = live(
		setStat(newBody(STATS), "energy", 100, STATS).body,
		"sleep",
		3600,
	);
	expect(points(body, "energy")).toBe(100);
});

test("running 60 seconds: stamina 40, water 79; then standing 60 seconds: stamina 70", () => {
	const ran = live(newBody(STATS), "run", 60);
	expect([points(ran, "stamina"), points(ran, "hydration")]).toEqual([
		40, 79,
	]);
	expect(points(live(ran, "stand", 60), "stamina")).toBe(70);
});

test("walking 20 seconds: stamina 99", () => {
	expect(points(live(newBody(STATS), "walk", 20), "stamina")).toBe(99);
});

test("a day from new: food, water, energy stop at 0, stamina 100", () => {
	const body = live(newBody(STATS), "stand", 86400);
	expect([
		body.satiety,
		body.hydration,
		body.energy,
		points(body, "stamina"),
	]).toEqual([0, 0, 0, 100]);
});

test.each([
	[1, 120],
	[10, 7],
])(
	"%i point over %i minutes digests fully, exactly on time",
	(satiety, minutes) => {
		const start = setStat(
			newBody(STATS),
			"satiety",
			50,
			STATS,
		).body;
		const almost = live(
			eat(start, satiety, minutes),
			"stand",
			minutes * 60 - 1,
		);
		expect(almost.meals).toHaveLength(1);
		const done = live(almost, "stand", 1);
		expect(done.meals).toHaveLength(0);
		expect(
			done.satiety -
				live(start, "stand", minutes * 60).satiety,
		).toBe(satiety * PARTS_PER_POINT);
	},
);

test("20 ticks a second end where 1 tick a second does", () => {
	const start = eat(newBody(STATS), 10, 7);
	expect(live(start, "stand", 1200, 1)).toEqual(
		live(start, "stand", 1200, 20),
	);
});

test("trend is still only when the next tick changes nothing", () => {
	const empty = setStat(newBody(STATS), "hydration", 0, STATS).body;
	const trends = gauges(empty, at("stand"), UNITS, STATS).map(
		({ stat, trend }) => [stat, trend],
	);
	expect(trends).toEqual([
		["satiety", "down"],
		["hydration", "still"],
		["energy", "down"],
		["stamina", "still"],
		["blood", "still"],
		["heart_rate", "still"],
		["temperature", "still"],
		["fat", "still"],
		["muscle", "still"],
		["hygiene", "down"],
		["alcohol", "still"],
		["toxin", "still"],
	]);
});
