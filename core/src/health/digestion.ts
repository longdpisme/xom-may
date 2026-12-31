import {
	type Body,
	type Meal,
	type Nutrition,
	toParts,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import type { StatCode, Stats } from "./stats.ts";

export type MealResult = { kind: "ok"; body: Body } | { kind: "full" };

export function addMeal(body: Body, item: Nutrition, stats: Stats): MealResult {
	const fedStats = (["food", "water"] as const).filter(
		(code) => stats[code].enabled && item[code] > 0,
	);
	if (fedStats.every((code) => isFull(body, stats, code))) {
		return { kind: "full" };
	}
	const meal: Meal = {
		item: item.code,
		food: toParts(item.food),
		water: toParts(item.water),
		duration: item.minutes * UNITS_PER_MINUTE,
		elapsed: 0,
	};
	return {
		kind: "ok",
		body: { ...body, meals: [...body.meals, meal] },
	};
}

export function pendingParts(body: Body, stat: StatCode): number {
	return body.meals.reduce(
		(sum, meal) =>
			sum +
			mealTotal(meal, stat) -
			absorbed(meal, stat, meal.elapsed),
		0,
	);
}

export function gainWithin(
	meals: readonly Meal[],
	stat: StatCode,
	units: number,
): number {
	let gain = 0;
	for (const meal of meals) {
		const after = absorbed(
			meal,
			stat,
			Math.min(meal.duration, meal.elapsed + units),
		);
		gain += after - absorbed(meal, stat, meal.elapsed);
	}
	return gain;
}

export function digest(meals: readonly Meal[], units: number): readonly Meal[] {
	return meals.map((meal) => ({
		...meal,
		elapsed: Math.min(meal.duration, meal.elapsed + units),
	}));
}

// Adds the two numbers on screen, both rounded up, so players can check
// the rule themselves.
function isFull(body: Body, stats: Stats, code: "food" | "water"): boolean {
	return (
		toWholePoints(body[code]) +
			toWholePoints(pendingParts(body, code)) >=
		stats[code].max
	);
}

// From total and elapsed, never a stored rate: a rounded rate ends meals
// early or late.
function absorbed(meal: Meal, stat: StatCode, elapsed: number): number {
	return Math.floor((mealTotal(meal, stat) * elapsed) / meal.duration);
}

function mealTotal(meal: Meal, stat: StatCode): number {
	return stat === "food" || stat === "water" ? meal[stat] : 0;
}
