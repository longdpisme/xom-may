import {
	type Body,
	clampParts,
	isEmpty,
	shownPoints,
	toParts,
} from "./body.ts";
import { digest, gainWithin } from "./digestion.ts";
import { heal, type Injury } from "./injuries.ts";
import { needsAid } from "./life.ts";
import { type Moment, rates } from "./rates.ts";
import {
	mapStats,
	NEED_CODES,
	type NeedCode,
	type StatCode,
	type Stats,
	type StatValues,
} from "./stats.ts";

// Satiety beyond the maximum that makes 1 kg of fat.
const SURPLUS_PER_FAT = 25;

export type StepResult = {
	readonly body: Body;
	readonly digested: readonly string[];
	readonly emptied: readonly NeedCode[];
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
	const isRacing =
		shownPoints({ ...body, ...values }, stats, "heart_rate") >=
		stats.heart_rate.thresholds.dizzy;
	const next: Body = {
		...values,
		meals: meals.filter((meal) => meal.elapsed < meal.duration),
		injuries,
		reviving: body.reviving,
		dry:
			values.hydration <= toParts(stats.hydration.min)
				? body.dry + units
				: 0,
		racing: isRacing ? body.racing + units : 0,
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
	const moved = mapStats(
		(code) =>
			body[code] +
			rate[code] * units +
			gainWithin(body.meals, code, units),
	);
	// Only food makes fat, not the satiety that first aid gives.
	const surplus = Math.min(
		gainWithin(body.meals, "satiety", units),
		Math.max(0, moved.satiety - toParts(stats.satiety.max)),
	);
	const next: StatValues = {
		...moved,
		fat:
			settle(body.fat, rate.fat * units, stats.fat.start) +
			gainWithin(body.meals, "fat", units) +
			Math.floor(surplus / SURPLUS_PER_FAT),
		muscle: settle(
			body.muscle,
			rate.muscle * units,
			stats.muscle.start,
		),
	};
	return mapStats((code) =>
		stats[code].enabled
			? clampParts(next[code], stats[code])
			: body[code],
	);
}

export type SetStatResult = {
	readonly body: Body;
	readonly emptied: readonly NeedCode[];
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

// One effort, like a punch. null: not enough stamina for it.
export function exert(
	body: Body,
	points: number,
	stats: Stats,
): SetStatResult | null {
	const { enabled, min } = stats.stamina;
	if (!enabled) {
		return { body, emptied: [] };
	}
	const stamina = body.stamina - toParts(points);
	if (stamina < toParts(min)) {
		return null;
	}
	const next = { ...body, stamina };
	return { body: next, emptied: emptiedStats(body, next, stats) };
}

function emptiedStats(
	before: Body,
	after: Body,
	stats: Stats,
): readonly NeedCode[] {
	return NEED_CODES.filter(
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
