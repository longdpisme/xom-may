import {
	type Body,
	isEmpty,
	PARTS_PER_POINT,
	toParts,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import { bleedRate } from "./injuries.ts";
import { isInWindow } from "./rhythm.ts";
import { isDizzy, isTired } from "./signs.ts";
import type { Activity, StatCode, Stats } from "./stats.ts";

// What the tick knows besides the body.
export type Moment = {
	readonly activity: Activity;
	// Game minutes since the start of the world.
	readonly minute: number;
	// Someone is giving first aid.
	readonly reviving: boolean;
};

const WINDOW_FACTOR = 1.5;
const REVIVE_RATE = perMinute(10);

// Parts per 1/20 second, digestion not included.
export function rates(
	body: Body,
	moment: Moment,
	stats: Stats,
): Readonly<Record<StatCode, number>> {
	const { activity, minute, reviving } = moment;
	const base = (code: StatCode) => stats[code].rates[activity];
	const percent = percents(body, stats);
	const window = isInWindow(body.rhythm, minute) ? WINDOW_FACTOR : 1;
	const energy = base("energy") > 0 ? percent.rest : percent.fatigue;
	const stamina =
		base("stamina") > 0 ? percent.recovery : percent.exertion;
	return {
		food: reviving
			? REVIVE_RATE
			: perMinute((base("food") * percent.hunger) / 100),
		water: reviving
			? REVIVE_RATE
			: perMinute((base("water") * percent.thirst) / 100),
		energy: perMinute((base("energy") * energy * window) / 100),
		stamina: perMinute((base("stamina") * stamina) / 100),
		fat: perMinute(fatChange(body, base("fat"), stats)),
		muscle: perMinute(muscleChange(body, base("muscle"), stats)),
		blood: reviving
			? REVIVE_RATE
			: bloodRate(body, base("blood"), stats),
	};
}

type Percents = {
	readonly exertion: number;
	readonly recovery: number;
	readonly rest: number;
	readonly hunger: number;
	readonly thirst: number;
	readonly fatigue: number;
};

// Everything that speeds a rate up or slows it down is summed here and
// clamped once, so effects cannot pile up into a spiral.
function percents(body: Body, stats: Stats): Percents {
	const muscle = (toWholePoints(body.muscle) - stats.muscle.start) / 2;
	const fat = (toWholePoints(body.fat) - stats.fat.start) / 2;
	const dizzy = isDizzy(body, stats) ? 50 : 0;
	const tired = isTired(body, stats) ? 50 : 0;
	return {
		exertion: clampPercent(100 - muscle + fat + dizzy),
		recovery: clampPercent(100 + muscle - fat - dizzy - tired),
		// Not slowed by being tired: sleep must always help.
		rest: clampPercent(100 + muscle - fat - dizzy),
		hunger: clampPercent(100 + muscle),
		thirst: clampPercent(100 + fat),
		fatigue: clampPercent(100 + fat),
	};
}

function clampPercent(value: number): number {
	return Math.min(150, Math.max(50, value));
}

function isFed(body: Body, stats: Stats): boolean {
	return body.food >= toParts(stats.food.thresholds.fed);
}

function fatChange(body: Body, base: number, stats: Stats): number {
	const starved = isEmpty(body, stats, "food") ? 0.25 : 0;
	const isLow = body.fat < toParts(stats.fat.start);
	const regained = isLow && isFed(body, stats) ? 0.05 : 0;
	return base + regained - starved;
}

function muscleChange(body: Body, base: number, stats: Stats): number {
	const isHungry = isEmpty(body, stats, "food");
	if (base !== 0 && !isHungry && !isEmpty(body, stats, "energy")) {
		return base;
	}
	if (isHungry && isEmpty(body, stats, "fat")) {
		return -0.25;
	}
	const normal = toParts(stats.muscle.start);
	if (body.muscle > normal) {
		return -0.04;
	}
	return body.muscle < normal && isFed(body, stats) ? 0.05 : 0;
}

function bloodRate(body: Body, base: number, stats: Stats): number {
	if (body.injuries.length > 0) {
		return -bleedRate(body.injuries);
	}
	const isDrained =
		isEmpty(body, stats, "food") || isEmpty(body, stats, "water");
	return isDrained ? 0 : perMinute(base);
}

function perMinute(points: number): number {
	return Math.round((points * PARTS_PER_POINT) / UNITS_PER_MINUTE);
}
