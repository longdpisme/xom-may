import {
	BODY_PARTS,
	type Body,
	type Care,
	DAY,
	type Digesting,
	FULL,
	HEAL_UNITS,
	type Injury,
	MAX_BLEED,
	MAX_INJURIES,
	type Rhythm,
	STATS,
	type Stats,
} from "../health/index.ts";
import { isIntegerBetween } from "../shared/index.ts";

type Fields = Readonly<Record<string, unknown>>;

export function decodeBody(data: unknown): Body | null {
	if (!isRecord(data) || !isStats(data) || !isCount(data.dry)) {
		return null;
	}
	const digesting = decodeList(data.digesting, decodeDigesting);
	const injuries = decodeList(data.injuries, decodeInjury);
	const rhythm = decodeRhythm(data.rhythm);
	if (digesting === null || injuries === null || rhythm === null) {
		return null;
	}
	const ids = new Set(injuries.map(({ id }) => id));
	if (ids.size < injuries.length || injuries.length > MAX_INJURIES) {
		return null;
	}
	const { food, water, energy, stamina, fat, muscle, blood, dry } = data;
	const stats = { food, water, energy, stamina, fat, muscle, blood };
	return { ...stats, digesting, injuries, dry, rhythm };
}

function decodeDigesting(data: Fields): Digesting | null {
	const { item, food, water, duration, elapsed } = data;
	const valid =
		typeof item === "string" &&
		isParts(food) &&
		isParts(water) &&
		isCount(duration) &&
		isCount(elapsed) &&
		elapsed < duration;
	return valid ? { item, food, water, duration, elapsed } : null;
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

export function isRecord(value: unknown): value is Fields {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value)
	);
}

export function isOneOf<T extends string>(
	values: readonly T[],
	value: unknown,
): value is T {
	return values.some((entry) => entry === value);
}

export function isCount(value: unknown): value is number {
	return isIntegerBetween(value, 0, Number.MAX_SAFE_INTEGER);
}

function isStats(data: Fields): data is Fields & Stats {
	return STATS.every((stat) => isParts(data[stat]));
}

function isParts(value: unknown): value is number {
	return isIntegerBetween(value, 0, FULL);
}
