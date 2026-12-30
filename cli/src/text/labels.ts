import type { Activity, Clock, Stat } from "@city/core";

export const STAT_LABELS: Readonly<Record<Stat, string>> = {
	food: "No",
	water: "Khát",
	energy: "Sức",
	breath: "Hơi",
};

export const ACTIVITY_LABELS: Readonly<Record<Activity, string>> = {
	stand: "đứng",
	walk: "đi bộ",
	run: "chạy",
	sleep: "ngủ",
};

export function dayTimeText(clock: Clock): string {
	return `Ngày ${clock.day}, ${timeText(clock)}`;
}

export function clockText(clock: Clock): string {
	return `${dayTimeText(clock)}, ${clock.period === "day" ? "ban ngày" : "ban đêm"}`;
}

export function timeText(clock: Clock): string {
	return `${pad(clock.hour)}:${pad(clock.minute)}`;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}
