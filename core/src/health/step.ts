import {
	type Body,
	FULL,
	NORMAL_POINTS,
	PARTS_PER_POINT,
	type Stat,
	type Stats,
} from "./body.ts";
import { digest, gainWithin } from "./digestion.ts";
import { heal, type Injury } from "./injuries.ts";
import { type Moment, rates } from "./rates.ts";

export type NeedStat = "food" | "water" | "energy";
const NEEDS: readonly NeedStat[] = ["food", "water", "energy"];
const NORMAL = NORMAL_POINTS * PARTS_PER_POINT;
const FOOD_PER_FAT = 10;

export type StepResult = {
	readonly body: Body;
	readonly digested: readonly string[];
	readonly emptied: readonly NeedStat[];
	readonly healed: readonly Injury[];
};

export function step(body: Body, moment: Moment, units: number): StepResult {
	const meals = digest(body.digesting, units);
	const { injuries, healed } = heal(body.injuries, units);
	const stats = nextStats(body, moment, units);
	const next: Body = {
		...stats,
		digesting: meals.filter((meal) => meal.elapsed < meal.duration),
		injuries,
		dry: stats.water === 0 ? body.dry + units : 0,
		rhythm: body.rhythm,
	};
	return {
		body: next,
		digested: meals
			.filter((meal) => meal.elapsed === meal.duration)
			.map((meal) => meal.item),
		emptied: emptiedStats(body, next),
		healed,
	};
}

export function nextStats(body: Body, moment: Moment, units: number): Stats {
	const rate = rates(body, moment);
	const { digesting } = body;
	const food =
		body.food +
		rate.food * units +
		gainWithin(digesting, "food", units);
	const water =
		body.water +
		rate.water * units +
		gainWithin(digesting, "water", units);
	const surplus = Math.floor(Math.max(0, food - FULL) / FOOD_PER_FAT);
	return {
		food: clamp(food),
		water: clamp(water),
		energy: clamp(body.energy + rate.energy * units),
		stamina: clamp(body.stamina + rate.stamina * units),
		fat: clamp(settle(body.fat, rate.fat * units) + surplus),
		muscle: clamp(settle(body.muscle, rate.muscle * units)),
		blood: clamp(body.blood + rate.blood * units),
	};
}

export type SetStatResult = {
	readonly body: Body;
	readonly emptied: readonly NeedStat[];
};

export function setStat(body: Body, stat: Stat, points: number): SetStatResult {
	const next = { ...body, [stat]: points * PARTS_PER_POINT };
	return { body: next, emptied: emptiedStats(body, next) };
}

function emptiedStats(before: Body, after: Body): readonly NeedStat[] {
	return NEEDS.filter((stat) => before[stat] > 0 && after[stat] === 0);
}

function clamp(value: number): number {
	return Math.min(FULL, Math.max(0, value));
}

// Stops at normal on the way through: fat and muscle drift back to it
// and must not swing around it.
function settle(value: number, change: number): number {
	const next = value + change;
	const crossed =
		(value < NORMAL && next > NORMAL) ||
		(value > NORMAL && next < NORMAL);
	return crossed ? NORMAL : next;
}
