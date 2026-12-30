import type { Gauge } from "@city/core";

const CELLS = 20;
const POINTS_PER_CELL = 5;

export function barText({ points }: Gauge): string {
	const filled = Math.ceil(points / POINTS_PER_CELL);
	return "█".repeat(filled) + "░".repeat(CELLS - filled);
}
