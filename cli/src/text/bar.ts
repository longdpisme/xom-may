import type { Gauge } from "@city/core";

const CELLS = 20;

export function barText({ points, min, max }: Gauge): string {
	const filled = Math.ceil(((points - min) * CELLS) / (max - min));
	return "█".repeat(filled) + "░".repeat(CELLS - filled);
}
