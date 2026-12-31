import {
	type Activity,
	type BodyPart,
	type Cause,
	type Clock,
	MM_PER_METER,
	type Point,
} from "@city/core";

export const ACTIVITY_LABELS: Readonly<Record<Activity, string>> = {
	stand: "standing",
	walk: "walking",
	run: "running",
	sleep: "sleeping",
	train: "training",
};

export const PART_LABELS: Readonly<Record<BodyPart, string>> = {
	head: "head",
	torso: "torso",
	"left-arm": "left arm",
	"right-arm": "right arm",
	"left-leg": "left leg",
	"right-leg": "right leg",
};

export const CAUSE_LABELS: Readonly<Record<Cause, string>> = {
	"blood-loss": "blood loss",
	poisoning: "poisoning",
	alcohol: "alcohol",
	heart: "a racing heart",
	thirst: "thirst",
	hunger: "hunger",
};

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const WINDOW_HOURS = 8;

export function dayTimeText(clock: Clock): string {
	return `Day ${clock.day}, ${timeText(clock)}`;
}

export function clockText(clock: Clock): string {
	const period = clock.period === "day" ? "daytime" : "nighttime";
	return `${dayTimeText(clock)}, ${period}`;
}

// start: minute of the day.
export function sleepWindowText(start: number): string {
	const minute = start % MINUTES_PER_HOUR;
	const from = Math.floor(start / MINUTES_PER_HOUR);
	const to = (from + WINDOW_HOURS) % HOURS_PER_DAY;
	return `${pad(from)}:${pad(minute)}-${pad(to)}:${pad(minute)}`;
}

export function timeText(clock: Clock): string {
	return `${pad(clock.hour)}:${pad(clock.minute)}`;
}

// From millimeters: 1500 is "1.5m".
export function lengthText(length: number): string {
	return `${metersOf(length)}m`;
}

// "4, 1.5", as "game char position" takes it.
export function pointText({ x, y }: Point): string {
	return `${metersOf(x)}, ${metersOf(y)}`;
}

function metersOf(length: number): number {
	return Number((length / MM_PER_METER).toFixed(2));
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}
