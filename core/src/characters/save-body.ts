import {
	BODY_PARTS,
	type Body,
	type Care,
	DAY,
	EFFECT_MODES,
	type Effect,
	fitBody,
	HEAL_UNITS,
	type Injury,
	MAX_AMOUNT,
	MAX_BLEED,
	MAX_INJURIES,
	type Meal,
	mapStats,
	type Rhythm,
	STAT_CODES,
	type Stats,
	type StatValues,
} from "../health/index.ts";
import {
	type Fields,
	isCount,
	isIntegerBetween,
	isOneOf,
	isRecord,
} from "../shared/index.ts";

export function decodeBody(data: unknown, stats: Stats): Body | null {
	if (
		!isRecord(data) ||
		!isStatValues(data) ||
		!isCount(data.dry) ||
		!isCount(data.racing) ||
		typeof data.reviving !== "boolean"
	) {
		return null;
	}
	const meals = decodeList(data.meals, decodeMeal);
	const injuries = decodeList(data.injuries, decodeInjury);
	const rhythm = decodeRhythm(data.rhythm);
	if (meals === null || injuries === null || rhythm === null) {
		return null;
	}
	const ids = new Set(injuries.map(({ id }) => id));
	if (ids.size < injuries.length || injuries.length > MAX_INJURIES) {
		return null;
	}
	const { dry, racing, reviving } = data;
	const values = mapStats((code) => data[code]);
	return fitBody(
		{ ...values, meals, injuries, reviving, dry, racing, rhythm },
		stats,
	);
}

function decodeMeal(data: Fields): Meal | null {
	const { item, duration, elapsed } = data;
	const effects = decodeList(data.effects, decodeEffect);
	const valid =
		typeof item === "string" &&
		effects !== null &&
		isCount(duration) &&
		isCount(elapsed) &&
		elapsed < duration;
	return valid ? { item, effects, duration, elapsed } : null;
}

function decodeEffect(data: Fields): Effect | null {
	const { stat, mode, amount } = data;
	const valid =
		isOneOf(STAT_CODES, stat) &&
		isOneOf(EFFECT_MODES, mode) &&
		typeof amount === "number" &&
		Math.abs(amount) <= MAX_AMOUNT;
	return valid ? { stat, mode, amount } : null;
}

function decodeInjury(data: Fields): Injury | null {
	const { id, part, bleed } = data;
	const care = decodeCare(data.care);
	const valid =
		isIntegerBetween(id, 1, Number.MAX_SAFE_INTEGER) &&
		isOneOf(BODY_PARTS, part) &&
		isIntegerBetween(bleed, 1, MAX_BLEED) &&
		care !== null;
	return valid ? { id, part, bleed, care } : null;
}

function decodeCare(data: unknown): Care | null {
	if (!isRecord(data)) {
		return null;
	}
	const { kind, left } = data;
	if (kind === "open") {
		return { kind };
	}
	return kind === "bandaged" && isIntegerBetween(left, 1, HEAL_UNITS)
		? { kind, left }
		: null;
}

function decodeRhythm(data: unknown): Rhythm | null {
	if (!isRecord(data)) {
		return null;
	}
	const { start, asleepAt, shiftedAt } = data;
	const valid =
		isIntegerBetween(start, 0, DAY - 1) &&
		(asleepAt === null || isCount(asleepAt)) &&
		(shiftedAt === null || isCount(shiftedAt));
	return valid ? { start, asleepAt, shiftedAt } : null;
}

function decodeList<T>(
	data: unknown,
	decode: (entry: Fields) => T | null,
): readonly T[] | null {
	if (!Array.isArray(data)) {
		return null;
	}
	const list = data
		.map((entry) => (isRecord(entry) ? decode(entry) : null))
		.filter((entry) => entry !== null);
	return list.length === data.length ? list : null;
}

function isStatValues(data: Fields): data is Fields & StatValues {
	return STAT_CODES.every((code) => isCount(data[code]));
}
