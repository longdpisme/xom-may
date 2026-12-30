import { isIntegerBetween } from "./checks.ts";

export type Fields = Readonly<Record<string, unknown>>;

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
