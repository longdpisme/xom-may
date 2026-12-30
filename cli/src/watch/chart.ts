import { PARTS_PER_POINT } from "@city/core";

export const MAX_COLUMNS = 60;
const LEVELS = "▁▂▃▄▅▆▇█";

// One value per real second, newest last.
export type Series = {
	readonly second: number;
	readonly values: readonly number[];
};

export type Chart = {
	readonly low: number;
	readonly high: number;
	readonly columns: string;
};

export function addSample(
	series: Series | undefined,
	second: number,
	value: number,
): Series {
	if (series === undefined) {
		return { second, values: [value] };
	}
	const passed = second - series.second;
	if (passed <= 0) {
		return {
			...series,
			values: [...series.values.slice(0, -1), value],
		};
	}
	// A slow answer can skip seconds.
	// Repeat the last value so one column stays one second.
	const gap = Math.min(passed - 1, MAX_COLUMNS);
	const skipped = Array<number>(gap).fill(series.values.at(-1) ?? value);
	return {
		second,
		values: [...series.values, ...skipped, value].slice(
			-MAX_COLUMNS,
		),
	};
}

export function drawChart(series: Series, width: number): Chart {
	const values = series.values.slice(-width);
	const { low, high } = chartRange(
		Math.min(...values),
		Math.max(...values),
	);
	const columns = values
		.map((value) => levelOf((value - low) / (high - low)))
		.join("");
	return { low, high, columns: columns.padStart(width) };
}

// At least one point tall, so a tiny change does not look like a swing.
function chartRange(low: number, high: number): { low: number; high: number } {
	if (high - low >= PARTS_PER_POINT) {
		return { low, high };
	}
	const below =
		Math.max(0, Math.ceil(low / PARTS_PER_POINT) - 1) *
		PARTS_PER_POINT;
	const base = below + PARTS_PER_POINT >= high ? below : low;
	return { low: base, high: base + PARTS_PER_POINT };
}

function levelOf(share: number): string {
	const index = Math.min(
		LEVELS.length - 1,
		Math.floor(share * LEVELS.length),
	);
	return LEVELS.charAt(index);
}
