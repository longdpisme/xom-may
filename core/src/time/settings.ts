import {
	type ConfigResult,
	fail,
	integer,
	ok,
	table,
	timeOfDay,
} from "../shared/index.ts";

export type ClockSettings = {
	readonly dayMinutes: number;
	readonly startTime: number;
	readonly dayStart: number;
	readonly nightStart: number;
};

export function parseClock(data: unknown): ConfigResult<ClockSettings> {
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
