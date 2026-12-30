import type { Nutrition } from "./health/index.ts";
import { parseName } from "./names.ts";

export type ClockSettings = {
	readonly dayMinutes: number;
	readonly startTime: number;
	readonly dayStart: number;
	readonly nightStart: number;
};

export type Settings = {
	readonly mainCharacter: string;
	readonly tickRate: number;
	readonly speed: number;
	readonly clock: ClockSettings;
};

export type Item = Nutrition & { readonly name: string };

export type ConfigRule =
	| { kind: "integer"; min: number; max: number }
	| { kind: "one-of"; values: readonly number[] }
	| { kind: "time-of-day" }
	| { kind: "day-before-night" }
	| { kind: "character-name" }
	| { kind: "text" }
	| { kind: "item-code" }
	| { kind: "duplicate-code" }
	| { kind: "no-effect" }
	| { kind: "table" }
	| { kind: "list" }
	| { kind: "unknown-key" };

export type ConfigError = { readonly where: string; readonly rule: ConfigRule };
export type ConfigResult<T> =
	{ kind: "ok"; value: T } | { kind: "error"; error: ConfigError };

export const TICK_RATES: readonly number[] = [1, 2, 4, 5, 10, 20];
export const MAX_SPEED = 3600;
const MINUTES_PER_HOUR = 60;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseSettings(data: unknown): ConfigResult<Settings> {
	const root = table(data, "", [
		"main_character",
		"tick_rate",
		"speed",
		"clock",
	]);
	if (root.kind === "error") {
		return root;
	}
	const mainCharacter = characterName(
		root.value.main_character ?? "Na",
		"main_character",
	);
	if (mainCharacter.kind === "error") {
		return mainCharacter;
	}
	const tickRate = oneOf(
		root.value.tick_rate ?? 5,
		"tick_rate",
		TICK_RATES,
	);
	if (tickRate.kind === "error") {
		return tickRate;
	}
	const speed = integer(root.value.speed ?? 1, "speed", 1, MAX_SPEED);
	if (speed.kind === "error") {
		return speed;
	}
	const clock = parseClock(root.value.clock ?? {});
	if (clock.kind === "error") {
		return clock;
	}
	return ok({
		mainCharacter: mainCharacter.value,
		tickRate: tickRate.value,
		speed: speed.value,
		clock: clock.value,
	});
}

function parseClock(data: unknown): ConfigResult<ClockSettings> {
	const root = table(data, "clock", [
		"day_minutes",
		"start_time",
		"day_start",
		"night_start",
	]);
	if (root.kind === "error") {
		return root;
	}
	const dayMinutes = integer(
		root.value.day_minutes ?? 48,
		"clock.day_minutes",
		1,
		1440,
	);
	if (dayMinutes.kind === "error") {
		return dayMinutes;
	}
	const startTime = timeOfDay(
		root.value.start_time ?? "06:00",
		"clock.start_time",
	);
	if (startTime.kind === "error") {
		return startTime;
	}
	const dayStart = timeOfDay(
		root.value.day_start ?? "06:00",
		"clock.day_start",
	);
	if (dayStart.kind === "error") {
		return dayStart;
	}
	const nightStart = timeOfDay(
		root.value.night_start ?? "18:00",
		"clock.night_start",
	);
	if (nightStart.kind === "error") {
		return nightStart;
	}
	if (dayStart.value >= nightStart.value) {
		return fail("clock.day_start", { kind: "day-before-night" });
	}
	return ok({
		dayMinutes: dayMinutes.value,
		startTime: startTime.value,
		dayStart: dayStart.value,
		nightStart: nightStart.value,
	});
}

export function parseItems(data: unknown): ConfigResult<readonly Item[]> {
	const root = table(data, "", ["items"]);
	if (root.kind === "error") {
		return root;
	}
	if (!Array.isArray(root.value.items)) {
		return fail("items", { kind: "list" });
	}
	const items: Item[] = [];
	for (const [index, entry] of root.value.items.entries()) {
		const item = parseItem(entry, `items[${index + 1}]`);
		if (item.kind === "error") {
			return item;
		}
		if (items.some((other) => other.code === item.value.code)) {
			return fail(`${item.value.code}.code`, {
				kind: "duplicate-code",
			});
		}
		items.push(item.value);
	}
	return ok(items);
}

function parseItem(data: unknown, position: string): ConfigResult<Item> {
	const root = table(data, position, [
		"code",
		"name",
		"food",
		"water",
		"minutes",
	]);
	if (root.kind === "error") {
		return root;
	}
	const { code, name } = root.value;
	if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
		return fail(`${position}.code`, { kind: "item-code" });
	}
	if (typeof name !== "string" || name.trim() === "") {
		return fail(`${code}.name`, { kind: "text" });
	}
	const food = integer(root.value.food ?? 0, `${code}.food`, 0, 100);
	if (food.kind === "error") {
		return food;
	}
	const water = integer(root.value.water ?? 0, `${code}.water`, 0, 100);
	if (water.kind === "error") {
		return water;
	}
	if (food.value === 0 && water.value === 0) {
		return fail(code, { kind: "no-effect" });
	}
	const minutes = integer(root.value.minutes, `${code}.minutes`, 1, 120);
	if (minutes.kind === "error") {
		return minutes;
	}
	return ok({
		code,
		name: name.trim(),
		food: food.value,
		water: water.value,
		minutes: minutes.value,
	});
}

// Unknown keys are errors: a typo like "tickrate" would silently
// fall back to the default.
function table(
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

function characterName(value: unknown, where: string): ConfigResult<string> {
	const parsed =
		typeof value === "string"
			? parseName(value)
			: { kind: "bad-name" as const };
	return parsed.kind === "ok"
		? ok(parsed.name)
		: fail(where, { kind: "character-name" });
}

function integer(
	value: unknown,
	where: string,
	min: number,
	max: number,
): ConfigResult<number> {
	const valid = isIntegerBetween(value, min, max);
	return valid ? ok(value) : fail(where, { kind: "integer", min, max });
}

function oneOf(
	value: unknown,
	where: string,
	values: readonly number[],
): ConfigResult<number> {
	const valid = typeof value === "number" && values.includes(value);
	return valid ? ok(value) : fail(where, { kind: "one-of", values });
}

function timeOfDay(value: unknown, where: string): ConfigResult<number> {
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

function ok<T>(value: T): ConfigResult<T> {
	return { kind: "ok", value };
}

function fail(
	where: string,
	rule: ConfigRule,
): { kind: "error"; error: ConfigError } {
	return { kind: "error", error: { where, rule } };
}
