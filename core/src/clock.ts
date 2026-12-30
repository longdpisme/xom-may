import type { ClockSettings } from "./config.ts";
import { UNITS_PER_SECOND } from "./health/index.ts";
import type { World } from "./world.ts";

export type Clock = {
	readonly day: number;
	readonly hour: number;
	readonly minute: number;
	readonly period: "day" | "night";
};

const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

export function clock(world: World, settings: ClockSettings): Clock {
	return clockAt(world.time, settings);
}

export function clockAt(time: number, settings: ClockSettings): Clock {
	const passed = Math.floor(
		(time * HOURS_PER_DAY) /
			(UNITS_PER_SECOND * settings.dayMinutes),
	);
	const total = settings.startTime + passed;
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
