export type ConfigRule =
	| { kind: "integer"; min: number; max: number }
	| { kind: "one-of"; values: readonly (number | string)[] }
	| { kind: "yes-no" }
	| { kind: "time-of-day" }
	| { kind: "day-before-night" }
	| { kind: "character-name" }
	| { kind: "text" }
	| { kind: "short-text"; max: number }
	| { kind: "decimal"; min: number; max: number }
	| { kind: "code" }
	| { kind: "missing-rows"; rows: readonly string[] }
	| { kind: "duplicate-code" }
	| { kind: "empty" }
	| { kind: "no-effect" }
	| { kind: "not-zero" }
	| { kind: "no-items" }
	| { kind: "shape"; max: number }
	| { kind: "unknown-item"; table: string }
	| { kind: "table" }
	| { kind: "unknown-key" };

export type ConfigError = { readonly where: string; readonly rule: ConfigRule };
export type ConfigResult<T> =
	{ kind: "ok"; value: T } | { kind: "error"; error: ConfigError };

const MINUTES_PER_HOUR = 60;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Unknown keys are errors: a typo like "tickrate" would silently
// fall back to the default.
export function table(
	data: unknown,
	where: string,
	keys: readonly string[],
): ConfigResult<Readonly<Record<string, unknown>>> {
	if (typeof data !== "object" || data === null || Array.isArray(data)) {
		return fail(where, { kind: "table" });
	}
	const unknownKey = Object.keys(data).find((key) => !keys.includes(key));
	if (unknownKey !== undefined) {
		const path =
			where === "" ? unknownKey : `${where}.${unknownKey}`;
		return fail(path, { kind: "unknown-key" });
	}
	return ok(data as Readonly<Record<string, unknown>>);
}

export function integer(
	value: unknown,
	where: string,
	min: number,
	max: number,
): ConfigResult<number> {
	const valid = isIntegerBetween(value, min, max);
	return valid ? ok(value) : fail(where, { kind: "integer", min, max });
}

export function oneOf(
	value: unknown,
	where: string,
	values: readonly number[],
): ConfigResult<number> {
	const valid = typeof value === "number" && values.includes(value);
	return valid ? ok(value) : fail(where, { kind: "one-of", values });
}

export function yesNo(value: unknown, where: string): ConfigResult<boolean> {
	return typeof value === "boolean"
		? ok(value)
		: fail(where, { kind: "yes-no" });
}

export function timeOfDay(value: unknown, where: string): ConfigResult<number> {
	const match =
		typeof value === "string" ? TIME_PATTERN.exec(value) : null;
	if (match === null) {
		return fail(where, { kind: "time-of-day" });
	}
	return ok(Number(match[1]) * MINUTES_PER_HOUR + Number(match[2]));
}

export function isIntegerBetween(
	value: unknown,
	min: number,
	max: number,
): value is number {
	return (
		typeof value === "number" &&
		Number.isInteger(value) &&
		value >= min &&
		value <= max
	);
}

export function ok<T>(value: T): ConfigResult<T> {
	return { kind: "ok", value };
}

export function fail(
	where: string,
	rule: ConfigRule,
): { kind: "error"; error: ConfigError } {
	return { kind: "error", error: { where, rule } };
}
