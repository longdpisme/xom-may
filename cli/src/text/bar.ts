import { type Gauge, PARTS_PER_POINT } from "@city/core";

const CELLS = 20;
const POINTS_PER_CELL = 5;
const RESET = "\x1b[0m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const GOOD_FROM = 50 * PARTS_PER_POINT;
const LOW_BELOW = 20 * PARTS_PER_POINT;

export function barText({ points }: Gauge): string {
	const filled = Math.ceil(points / POINTS_PER_CELL);
	return `[${"#".repeat(filled)}${".".repeat(CELLS - filled)}]`;
}

export function paint(text: string, parts: number, color: boolean): string {
	return color ? `${colorOf(parts)}${text}${RESET}` : text;
}

function colorOf(parts: number): string {
	if (parts >= GOOD_FROM) {
		return GREEN;
	}
	return parts < LOW_BELOW ? RED : YELLOW;
}
