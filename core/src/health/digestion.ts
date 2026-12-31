import {
	type Body,
	type Meal,
	type Nutrition,
	toParts,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import {
	type EffectMode,
	NEED_CODES,
	type StatCode,
	type Stats,
} from "./stats.ts";

// An item is refused once all of these that it fills are full.
const FILLED_CODES: readonly StatCode[] = [...NEED_CODES, "alcohol"];

export type MealResult = { kind: "ok"; body: Body } | { kind: "full" };

export function addMeal(body: Body, item: Nutrition, stats: Stats): MealResult {
	const filled = item.effects.filter(
		({ stat, mode, amount }) =>
			mode === "add" &&
			amount > 0 &&
			FILLED_CODES.includes(stat),
	);
	const isUseless = filled.every(
		({ stat }) => !stats[stat].enabled || isFull(body, stats, stat),
	);
	if (filled.length > 0 && isUseless) {
		return { kind: "full" };
	}
	const meal: Meal = {
		item: item.code,
		effects: item.effects,
		duration: item.digestTime * UNITS_PER_MINUTE,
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
			toParts(total(meal, stat, "add")) -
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

// First aid ends what keeps the heart racing, or it would soon race again.
export function calmMeals(meals: readonly Meal[]): readonly Meal[] {
	return meals.map((meal) => ({
		...meal,
		effects: meal.effects.filter(({ mode }) => mode !== "shift"),
	}));
}

// What all meals together do to a stat right now.
export function activeEffect(
	meals: readonly Meal[],
	stat: StatCode,
	mode: "shift" | "boost",
): number {
	return meals.reduce((sum, meal) => sum + total(meal, stat, mode), 0);
}

export function digest(meals: readonly Meal[], units: number): readonly Meal[] {
	return meals.map((meal) => ({
		...meal,
		elapsed: Math.min(meal.duration, meal.elapsed + units),
	}));
}

// Adds the two numbers on screen, both rounded up, so players can check
// the rule themselves.
function isFull(body: Body, stats: Stats, code: StatCode): boolean {
	return (
		toWholePoints(body[code]) +
			toWholePoints(pendingParts(body, code)) >=
		stats[code].max
	);
}

// From total and elapsed, never a stored rate: a rounded rate ends meals
// early or late.
function absorbed(meal: Meal, stat: StatCode, elapsed: number): number {
	const parts = toParts(total(meal, stat, "add"));
	return Math.floor((parts * elapsed) / meal.duration);
}

function total(meal: Meal, stat: StatCode, mode: EffectMode): number {
	return meal.effects.reduce(
		(sum, effect) =>
			effect.stat === stat && effect.mode === mode
				? sum + effect.amount
				: sum,
		0,
	);
}
