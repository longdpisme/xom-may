import type { Activity, Clock, Stat } from "@city/core";

export const STAT_LABELS: Readonly<Record<Stat, string>> = {
	food: "Food",
	water: "Water",
	energy: "Energy",
	stamina: "Stamina",
};

export const ACTIVITY_LABELS: Readonly<Record<Activity, string>> = {
	stand: "standing",
	walk: "walking",
	run: "running",
	sleep: "sleeping",
};

export function dayTimeText(clock: Clock): string {
	return `Day ${clock.day}, ${timeText(clock)}`;
}

export function clockText(clock: Clock): string {
	return `${dayTimeText(clock)}, ${clock.period === "day" ? "daytime" : "nighttime"}`;
}

export function timeText(clock: Clock): string {
	return `${pad(clock.hour)}:${pad(clock.minute)}`;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}
