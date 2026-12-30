import {
	type Body,
	type Digesting,
	MAX_POINTS,
	type Nutrition,
	PARTS_PER_POINT,
	type Stat,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";

export type ConsumeResult = { kind: "ok"; body: Body } | { kind: "full" };

export function consume(body: Body, item: Nutrition): ConsumeResult {
	const fedStats = (["food", "water"] as const).filter(
		(stat) => item[stat] > 0,
	);
	if (fedStats.every((stat) => isFull(body, stat))) {
		return { kind: "full" };
	}
	const meal: Digesting = {
		item: item.code,
		food: item.food * PARTS_PER_POINT,
		water: item.water * PARTS_PER_POINT,
		duration: item.minutes * UNITS_PER_MINUTE,
		elapsed: 0,
	};
	return {
		kind: "ok",
		body: { ...body, digesting: [...body.digesting, meal] },
	};
}

export function pendingParts(body: Body, stat: Stat): number {
	return body.digesting.reduce(
		(sum, meal) =>
			sum +
			mealTotal(meal, stat) -
			absorbed(meal, stat, meal.elapsed),
		0,
	);
}

export function gainWithin(
	meals: readonly Digesting[],
	stat: Stat,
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

export function gainPerMinute(meals: readonly Digesting[], stat: Stat): number {
	return meals.reduce(
		(sum, meal) =>
			sum +
			(mealTotal(meal, stat) * UNITS_PER_MINUTE) /
				meal.duration,
		0,
	);
}

export function digest(
	meals: readonly Digesting[],
	units: number,
): readonly Digesting[] {
	return meals.map((meal) => ({
		...meal,
		elapsed: Math.min(meal.duration, meal.elapsed + units),
	}));
}

// Adds the two numbers on screen, both rounded up, so players can check
// the rule themselves.
function isFull(body: Body, stat: "food" | "water"): boolean {
	return (
		toWholePoints(body[stat]) +
			toWholePoints(pendingParts(body, stat)) >=
		MAX_POINTS
	);
}

// From total and elapsed, never a stored rate: a rounded rate ends meals
// early or late.
function absorbed(meal: Digesting, stat: Stat, elapsed: number): number {
	return Math.floor((mealTotal(meal, stat) * elapsed) / meal.duration);
}

function mealTotal(meal: Digesting, stat: Stat): number {
	return stat === "food" || stat === "water" ? meal[stat] : 0;
}
