import { expect, test } from "vitest";
import {
	clock,
	faintOf,
	physique,
	type StatCode,
	type World,
} from "../src/index.ts";
import {
	act,
	character,
	eat,
	errorOf,
	fresh,
	move,
	points,
	SLOW,
	wait,
} from "./harness.ts";
import { STATS } from "./stats.ts";

// Whole days of play with the real commands, one look a second.
type Habit = {
	readonly eatsUnder: number; // food plus what is still digesting
	readonly trains: boolean;
};

const SECONDS_PER_DAY = 48 * 60;

function liveSecond(world: World, { eatsUnder, trains }: Habit): World {
	const { hour } = clock(world, SLOW.clock);
	let next = world;
	const isNight = hour >= 22 || hour < 6;
	const isAsleep = () => character(next).activity === "sleep";
	if (isNight) {
		return wait(
			isAsleep() ? next : act(next, { kind: "sleep" }),
			1,
		);
	}
	if (isAsleep()) {
		next = act(next, { kind: "wake" });
	}
	if (pointsSoon(next, "satiety") < eatsUnder) {
		const canEat = errorOf(next, eat("pho")) === "none";
		next = canEat ? act(next, eat("pho")) : next;
	}
	if (
		points(next, "hydration") < 50 &&
		pointsSoon(next, "hydration") < 70
	) {
		next = act(next, eat("nuoc-loc"));
	}
	return wait(trains ? train(next, hour) : next, 1);
}

function train(world: World, hour: number): World {
	const isTime = hour >= 8 && hour < 16;
	const isTraining = character(world).activity === "train";
	if (!isTime) {
		return isTraining ? act(world, move("stand")) : world;
	}
	return !isTraining && points(world, "stamina") === 100
		? act(world, move("train"))
		: world;
}

function pointsSoon(world: World, stat: "satiety" | "hydration"): number {
	const { meals } = character(world).body;
	const pending = meals.reduce((sum, meal) => {
		const total = meal.effects
			.filter((effect) => effect.stat === stat)
			.reduce((all, { amount }) => all + amount, 0);
		return sum + total * (1 - meal.elapsed / meal.duration);
	}, 0);
	return points(world, stat) + pending;
}

function liveDays(habit: Habit, days: number, until?: string) {
	let world = fresh;
	for (let second = 0; second < days * SECONDS_PER_DAY; second++) {
		world = liveSecond(world, habit);
		if (until !== undefined && shape(world) === until) {
			return { world, day: second / SECONDS_PER_DAY };
		}
	}
	return { world, day: Number.POSITIVE_INFINITY };
}

const bar = (world: World, stat: StatCode) => Math.ceil(points(world, stat));
const faint = (world: World) => faintOf(character(world).body, STATS);
const shape = (world: World) => physique(character(world).body, STATS);

test("a new one who drinks but never eats: unconscious after 521 minutes", () => {
	let world = fresh;
	let minute = 0;
	while (faint(world) === null && minute < 600) {
		const isDry = points(world, "hydration") < 50;
		world = wait(isDry ? act(world, eat("nuoc-loc")) : world, 60);
		minute += 1;
	}
	expect(minute).toBe(521);
	expect(faint(world)).toMatchObject({ cause: "hunger" });
});

test("eating when hungry: fat and muscle stay normal for 30 days", () => {
	const { world } = liveDays({ eatsUnder: 50, trains: false }, 30);
	expect(character(world).life.kind).toBe("alive");
	expect([bar(world, "fat"), bar(world, "muscle")]).toEqual([12, 28]);
});

test.each([
	["heavy", "always eating", { eatsUnder: 1000, trains: false }, 4, 7],
	["thin", "never eating", { eatsUnder: 0, trains: false }, 6, 9],
	["muscular", "training", { eatsUnder: 60, trains: true }, 7, 16],
] as const)("%s from %s, in the days promised", (to, _, habit, min, max) => {
	const { day } = liveDays(habit, max, to);
	expect(day).toBeGreaterThanOrEqual(min);
	expect(day).toBeLessThanOrEqual(max);
});
