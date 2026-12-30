import {
	type Activity,
	type Body,
	NORMAL_POINTS,
	PARTS_PER_POINT,
	type Stat,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import { bleedRate } from "./injuries.ts";
import { isInWindow } from "./rhythm.ts";
import { isDizzy } from "./signs.ts";

// What the tick knows besides the body.
export type Moment = {
	readonly activity: Activity;
	// Game minutes since the start of the world.
	readonly minute: number;
	// Someone is giving first aid.
	readonly aided: boolean;
};

type FastStat = "food" | "water" | "energy" | "stamina";

const NORMAL = NORMAL_POINTS * PARTS_PER_POINT;
const HALF = 50 * PARTS_PER_POINT;
const WINDOW_FACTOR = 1.5;
const AID_RATE = perMinute(10);

// Points a minute.
const BASE: Readonly<Record<Activity, Readonly<Record<FastStat, number>>>> = {
	stand: { food: -0.25, water: -0.5, energy: -0.25, stamina: 30 },
	walk: { food: -0.25, water: -0.5, energy: -0.25, stamina: -3 },
	run: { food: -0.5, water: -1, energy: -0.5, stamina: -60 },
	sleep: { food: -0.25, water: -0.5, energy: 0.5, stamina: 30 },
	train: { food: -0.75, water: -1.5, energy: -1, stamina: -30 },
};

const FAT_BURN: Readonly<Record<Activity, number>> = {
	stand: 0,
	walk: 0.1,
	run: 0.5,
	sleep: 0,
	train: 0.2,
};

// Parts per 1/20 second, digestion not included.
export function rates(
	body: Body,
	moment: Moment,
): Readonly<Record<Stat, number>> {
	const { activity, minute, aided } = moment;
	const base = BASE[activity];
	const percent = percents(body);
	const recovers = base.energy > 0;
	const energy =
		(base.energy *
			(recovers ? percent.recovery : percent.fatigue)) /
		100;
	const window = isInWindow(body.rhythm, minute) ? WINDOW_FACTOR : 1;
	const stamina = base.stamina > 0 ? percent.recovery : percent.exertion;
	return {
		food: aided
			? AID_RATE
			: perMinute((base.food * percent.hunger) / 100),
		water: aided
			? AID_RATE
			: perMinute((base.water * percent.thirst) / 100),
		energy: perMinute(energy * window),
		stamina: perMinute((base.stamina * stamina) / 100),
		fat: perMinute(fatChange(body, activity)),
		muscle: perMinute(muscleChange(body, activity)),
		blood: aided ? AID_RATE : bloodRate(body),
	};
}

type Percents = {
	readonly exertion: number;
	readonly recovery: number;
	readonly hunger: number;
	readonly thirst: number;
	readonly fatigue: number;
};

// Everything that speeds a rate up or slows it down is summed here and
// clamped once, so effects cannot pile up into a spiral.
function percents(body: Body): Percents {
	const muscle = (toWholePoints(body.muscle) - NORMAL_POINTS) / 2;
	const fat = (toWholePoints(body.fat) - NORMAL_POINTS) / 2;
	const dizzy = isDizzy(body) ? 50 : 0;
	return {
		exertion: clampPercent(100 - muscle + fat + dizzy),
		recovery: clampPercent(100 + muscle - fat - dizzy),
		hunger: clampPercent(100 + muscle),
		thirst: clampPercent(100 + fat),
		fatigue: clampPercent(100 + fat),
	};
}

function clampPercent(value: number): number {
	return Math.min(150, Math.max(50, value));
}

function fatChange(body: Body, activity: Activity): number {
	const starved = body.food === 0 ? 0.25 : 0;
	const regained = body.fat < NORMAL && body.food >= HALF ? 0.05 : 0;
	return regained - starved - FAT_BURN[activity];
}

function muscleChange(body: Body, activity: Activity): number {
	if (activity === "train" && body.food > 0 && body.energy > 0) {
		return 0.5;
	}
	if (body.food === 0 && body.fat === 0) {
		return -0.25;
	}
	if (body.muscle > NORMAL) {
		return -0.04;
	}
	return body.muscle < NORMAL && body.food >= HALF ? 0.05 : 0;
}

function bloodRate(body: Body): number {
	if (body.injuries.length > 0) {
		return -bleedRate(body.injuries);
	}
	return body.food > 0 && body.water > 0 ? perMinute(0.1) : 0;
}

function perMinute(points: number): number {
	return Math.round((points * PARTS_PER_POINT) / UNITS_PER_MINUTE);
}
