import {
	type Activity,
	type Body,
	FULL,
	PARTS_PER_POINT,
	type Stat,
	UNITS_PER_MINUTE,
} from "./body.ts";
import { digest, gainPerMinute, gainWithin } from "./digestion.ts";

// Parts per 1/20 second.
const RATES: Readonly<Record<Activity, Readonly<Record<Stat, number>>>> = {
	stand: { food: -3, water: -6, energy: -3, stamina: 360 },
	walk: { food: -3, water: -6, energy: -3, stamina: -36 },
	run: { food: -6, water: -12, energy: -6, stamina: -720 },
	sleep: { food: -3, water: -6, energy: 6, stamina: 360 },
};

export type NeedStat = Exclude<Stat, "stamina">;
const NEEDS: readonly NeedStat[] = ["food", "water", "energy"];

export type StepResult = {
	readonly body: Body;
	readonly digested: readonly string[];
	readonly emptied: readonly NeedStat[];
};

export function step(
	body: Body,
	activity: Activity,
	units: number,
): StepResult {
	const meals = digest(body.digesting, units);
	const next: Body = {
		food: nextValue(body, activity, "food", units),
		water: nextValue(body, activity, "water", units),
		energy: nextValue(body, activity, "energy", units),
		stamina: nextValue(body, activity, "stamina", units),
		digesting: meals.filter((meal) => meal.elapsed < meal.duration),
	};
	return {
		body: next,
		digested: meals
			.filter((meal) => meal.elapsed === meal.duration)
			.map((meal) => meal.item),
		emptied: emptiedStats(body, next),
	};
}

export function nextValue(
	body: Body,
	activity: Activity,
	stat: Stat,
	units: number,
): number {
	const change =
		RATES[activity][stat] * units +
		gainWithin(body.digesting, stat, units);
	return Math.min(FULL, Math.max(0, body[stat] + change));
}

export function partsPerMinute(
	body: Body,
	activity: Activity,
	stat: Stat,
): number {
	return (
		RATES[activity][stat] * UNITS_PER_MINUTE +
		gainPerMinute(body.digesting, stat)
	);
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
