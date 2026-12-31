import { type Body, clampParts, isEmpty, toParts } from "./body.ts";
import { digest, gainWithin } from "./digestion.ts";
import { heal, type Injury } from "./injuries.ts";
import { needsAid } from "./life.ts";
import { type Moment, rates } from "./rates.ts";
import {
	mapStats,
	type StatCode,
	type Stats,
	type StatValues,
} from "./stats.ts";

export type NeedStat = "food" | "water" | "energy";
const NEEDS: readonly NeedStat[] = ["food", "water", "energy"];
const FOOD_PER_FAT = 10;

export type StepResult = {
	readonly body: Body;
	readonly digested: readonly string[];
	readonly emptied: readonly NeedStat[];
	readonly healed: readonly Injury[];
};

export function step(
	body: Body,
	moment: Moment,
	units: number,
	stats: Stats,
): StepResult {
	const meals = digest(body.meals, units);
	const { injuries, healed } = heal(body.injuries, units);
	const values = nextValues(body, moment, units, stats);
	const next: Body = {
		...values,
		meals: meals.filter((meal) => meal.elapsed < meal.duration),
		injuries,
		reviving: body.reviving,
		dry:
			values.water <= toParts(stats.water.min)
				? body.dry + units
				: 0,
		rhythm: body.rhythm,
	};
	return {
		body: {
			...next,
			reviving: next.reviving && needsAid(next, stats),
		},
		digested: meals
			.filter((meal) => meal.elapsed === meal.duration)
			.map((meal) => meal.item),
		emptied: emptiedStats(body, next, stats),
		healed,
	};
}

export function nextValues(
	body: Body,
	moment: Moment,
	units: number,
	stats: Stats,
): StatValues {
	const rate = rates(body, moment, stats);
	const { meals } = body;
	const food =
		body.food +
		rate.food * units +
		gainWithin(meals, "food", units);
	const water =
		body.water +
		rate.water * units +
		gainWithin(meals, "water", units);
	const fat = settle(body.fat, rate.fat * units, stats.fat.start);
	const surplus = Math.max(0, food - toParts(stats.food.max));
	const next: StatValues = {
		food,
		water,
		energy: body.energy + rate.energy * units,
		stamina: body.stamina + rate.stamina * units,
		fat: fat + Math.floor(surplus / FOOD_PER_FAT),
		muscle: settle(
			body.muscle,
			rate.muscle * units,
			stats.muscle.start,
		),
		blood: body.blood + rate.blood * units,
	};
	return mapStats((code) =>
		stats[code].enabled
			? clampParts(next[code], stats[code])
			: body[code],
	);
}

export type SetStatResult = {
	readonly body: Body;
	readonly emptied: readonly NeedStat[];
};

export function setStat(
	body: Body,
	stat: StatCode,
	points: number,
	stats: Stats,
): SetStatResult {
	const next = { ...body, [stat]: toParts(points) };
	return { body: next, emptied: emptiedStats(body, next, stats) };
}

function emptiedStats(
	before: Body,
	after: Body,
	stats: Stats,
): readonly NeedStat[] {
	return NEEDS.filter(
		(code) =>
			!isEmpty(before, stats, code) &&
			isEmpty(after, stats, code),
	);
}

// Stops at start on the way through: fat and muscle drift back to it
// and must not swing around it.
function settle(value: number, change: number, start: number): number {
	const normal = toParts(start);
	const next = value + change;
	const crossed =
		(value < normal && next > normal) ||
		(value > normal && next < normal);
	return crossed ? normal : next;
}
