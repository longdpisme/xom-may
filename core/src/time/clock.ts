import { UNITS_PER_SECOND } from "../health/index.ts";
import type { ClockSettings } from "./settings.ts";

export type Clock = {
	readonly day: number;
	readonly hour: number;
	readonly minute: number;
	readonly period: "day" | "night";
};

const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

// Game minutes since 00:00 of day 1.
export function minuteAt(time: number, settings: ClockSettings): number {
	const passed = Math.floor(
		(time * HOURS_PER_DAY) /
			(UNITS_PER_SECOND * settings.dayMinutes),
	);
	return settings.startTime + passed;
}

export function clockAt(time: number, settings: ClockSettings): Clock {
	const total = minuteAt(time, settings);
	const today = total % MINUTES_PER_DAY;
	return {
		day: Math.floor(total / MINUTES_PER_DAY) + 1,
		hour: Math.floor(today / MINUTES_PER_HOUR),
		minute: today % MINUTES_PER_HOUR,
		period:
			today >= settings.dayStart &&
			today < settings.nightStart
				? "day"
				: "night",
	};
}
