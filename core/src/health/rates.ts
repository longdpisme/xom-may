import {
	type Body,
	isEmpty,
	PARTS_PER_POINT,
	shownPoints,
	toParts,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import { activeEffect } from "./digestion.ts";
import { bleedRate } from "./injuries.ts";
import { isInWindow } from "./rhythm.ts";
import { has, isDizzy, isTired } from "./signs.ts";
import { type Activity, mapStats, type StatCode, type Stats } from "./stats.ts";

// What the tick knows besides the body.
export type Moment = {
	readonly activity: Activity;
	// Game minutes since the start of the world.
	readonly minute: number;
	// Percent of the most the body can carry, 0 to 100.
	readonly load: number;
};

const WINDOW_FACTOR = 1.5;
const REVIVE_RATE = perMinute(10);
const REVIVE_RATES = {
	satiety: REVIVE_RATE,
	hydration: REVIVE_RATE,
	blood: REVIVE_RATE,
	alcohol: -REVIVE_RATE,
	toxin: -REVIVE_RATE,
};
// For each kg above or below the start.
const PERCENT_PER_FAT = 1.25;
const PERCENT_PER_MUSCLE = 1;
// For each beat a minute above what the activity needs.
const PERCENT_PER_BEAT = 1;

// Points a minute.
const VOMIT = { satiety: 1, hydration: 1.5 };
const NO_VOMIT = { satiety: 0, hydration: 0 };
const SEVERE_BLOOD_LOSS = 0.5;
// Degrees above normal while sick.
const FEVER = 2.5;
// Beats a minute: for each point of blood lost, for each degree over
// WARM above normal, and while drunk.
const BEATS_PER_BLOOD = 1;
const BEATS_PER_DEGREE = 10;
const BEATS_WHEN_DRUNK = 10;
const WARM = 1;
const MAX_BOOST = 100;
// For each percent of the most the body can carry.
const PERCENT_PER_LOAD = 1;
const BEATS_PER_LOAD = 0.5;

// Parts per 1/20 second. Of digestion only what speeds things up or
// moves a target, not what it adds.
export function rates(
	body: Body,
	moment: Moment,
	stats: Stats,
): Readonly<Record<StatCode, number>> {
	const plain = plainRates(body, moment, stats);
	return mapStats((code) => {
		const rate = plain[code];
		const boost = activeEffect(body.meals, code, "boost");
		const percent = Math.max(-100, Math.min(MAX_BOOST, boost));
		return rate > 0
			? Math.round((rate * (100 + percent)) / 100)
			: rate;
	});
}

// Before the boosts of meals. First aid takes over some of the rates.
function plainRates(
	body: Body,
	moment: Moment,
	stats: Stats,
): Readonly<Record<StatCode, number>> {
	const { minute, activity, load } = moment;
	const base = (code: StatCode) => stats[code].rates[activity];
	const percent = percents(body, moment, stats);
	const window = isInWindow(body.rhythm, minute) ? WINDOW_FACTOR : 1;
	const energy = base("energy") > 0 ? percent.rest : percent.fatigue;
	const stamina =
		base("stamina") > 0 ? percent.recovery : percent.exertion;
	const isSick = has(body, stats, "sick");
	const vomit = isSick ? VOMIT : NO_VOMIT;
	const satiety = (base("satiety") * percent.hunger) / 100;
	const hydration = (base("hydration") * percent.thirst) / 100;
	const beats = pullTo(
		body,
		stats,
		"heart_rate",
		extraBeats(body, stats) + load * BEATS_PER_LOAD,
	);
	const degrees = pullTo(body, stats, "temperature", isSick ? FEVER : 0);
	return {
		satiety: perMinute(satiety - vomit.satiety),
		hydration: perMinute(hydration - vomit.hydration),
		energy: perMinute((base("energy") * energy * window) / 100),
		stamina: perMinute((base("stamina") * stamina) / 100),
		fat: perMinute(fatChange(body, base("fat"), stats)),
		muscle: perMinute(muscleChange(body, base("muscle"), stats)),
		blood: bloodRate(body, base("blood"), stats),
		heart_rate: perMinute(base("heart_rate") + beats),
		temperature: perMinute(base("temperature") + degrees),
		hygiene: perMinute(base("hygiene")),
		alcohol: perMinute(base("alcohol")),
		toxin: perMinute(base("toxin")),
		...(body.reviving ? REVIVE_RATES : {}),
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
function percents(body: Body, moment: Moment, stats: Stats): Percents {
	const above = (code: "fat" | "muscle") =>
		toWholePoints(body[code]) - stats[code].start;
	const muscle = above("muscle") * PERCENT_PER_MUSCLE;
	const fat = above("fat") * PERCENT_PER_FAT;
	const dizzy = isDizzy(body, stats) ? 50 : 0;
	const tired = isTired(body, stats) ? 50 : 0;
	const drunk = has(body, stats, "drunk") ? 50 : 0;
	const strain = strainOf(body, moment, stats) * PERCENT_PER_BEAT;
	const burden = moment.load * PERCENT_PER_LOAD;
	return {
		exertion: clampPercent(
			100 - muscle + fat + dizzy + strain + burden,
		),
		recovery: clampPercent(
			100 + muscle - fat - dizzy - tired - burden,
		),
		// Not slowed by being tired: sleep must always help.
		rest: clampPercent(100 + muscle - fat - dizzy),
		hunger: clampPercent(100 + muscle),
		thirst: clampPercent(100 + fat + drunk),
		fatigue: clampPercent(100 + fat + burden),
	};
}

// Points a minute back to the normal value, or to normal + shift.
function pullTo(
	body: Body,
	stats: Stats,
	code: StatCode,
	shift: number,
): number {
	const { start, pull } = stats[code];
	const target = start + shift + activeEffect(body.meals, code, "shift");
	return ((target - body[code] / PARTS_PER_POINT) * pull) / 100;
}

// How much faster than normal the heart wants to beat, activity and
// meals aside.
function extraBeats(body: Body, stats: Stats): number {
	const blood = stats.blood.start - shownPoints(body, stats, "blood");
	const { start } = stats.temperature;
	const degrees = body.temperature / PARTS_PER_POINT - start - WARM;
	return (
		Math.max(0, blood) * BEATS_PER_BLOOD +
		Math.max(0, degrees) * BEATS_PER_DEGREE +
		(has(body, stats, "drunk") ? BEATS_WHEN_DRUNK : 0)
	);
}

// Beats a minute above what the activity and the load settle at.
function strainOf(
	body: Body,
	{ activity, load }: Moment,
	stats: Stats,
): number {
	const { start, pull, rates: base } = stats.heart_rate;
	if (pull === 0) {
		return 0;
	}
	const needed =
		start + (base[activity] * 100) / pull + load * BEATS_PER_LOAD;
	return Math.max(0, body.heart_rate / PARTS_PER_POINT - needed);
}

function clampPercent(value: number): number {
	return Math.min(150, Math.max(50, value));
}

function isFed(body: Body, stats: Stats): boolean {
	return body.satiety >= toParts(stats.satiety.thresholds.fed);
}

// Kilograms a minute, like the one below.
function fatChange(body: Body, base: number, stats: Stats): number {
	const starved = isEmpty(body, stats, "satiety") ? 0.1 : 0;
	const isLow = body.fat < toParts(stats.fat.start);
	const regained = isLow && isFed(body, stats) ? 0.02 : 0;
	return base + regained - starved;
}

function muscleChange(body: Body, base: number, stats: Stats): number {
	const isHungry = isEmpty(body, stats, "satiety");
	if (base !== 0 && !isHungry && !isEmpty(body, stats, "energy")) {
		return base;
	}
	if (isHungry && isEmpty(body, stats, "fat")) {
		return -0.125;
	}
	const normal = toParts(stats.muscle.start);
	if (body.muscle > normal) {
		return -0.02;
	}
	return body.muscle < normal && isFed(body, stats) ? 0.025 : 0;
}

function bloodRate(body: Body, base: number, stats: Stats): number {
	const isSevere =
		shownPoints(body, stats, "toxin") >=
		stats.toxin.thresholds.severe;
	if (body.injuries.length > 0 || isSevere) {
		const poison = isSevere ? perMinute(SEVERE_BLOOD_LOSS) : 0;
		return -bleedRate(body.injuries) - poison;
	}
	const isDrained =
		isEmpty(body, stats, "satiety") ||
		isEmpty(body, stats, "hydration");
	return isDrained ? 0 : perMinute(base);
}

function perMinute(points: number): number {
	return Math.round((points * PARTS_PER_POINT) / UNITS_PER_MINUTE);
}
