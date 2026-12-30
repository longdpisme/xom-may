import { type Clock, type Gauge, type Item, type Trend, toWholePoints } from "@city/core";
import type { BodyView, CharacterView } from "../protocol.ts";
import { barText, paint } from "./bar.ts";
import { ACTIVITY_LABELS, dayTimeText, STAT_LABELS } from "./labels.ts";
import { decimalText, rateText } from "./numbers.ts";

const TREND_LABELS: Readonly<Record<Trend, string>> = {
	up: "rising",
	down: "falling",
	still: "steady",
};
const LABEL_WIDTH = 7;

export function stateText(body: BodyView): string {
	return `${ACTIVITY_LABELS[body.activity]}${body.tired ? ", tired" : ""}`;
}

export function bodyLines(body: BodyView, color: boolean): readonly string[] {
	return [
		`${body.name}, ${stateText(body)}`,
		...body.gauges.map((gauge) => gaugeLine(gauge, color)),
	];
}

function gaugeLine(gauge: Gauge, color: boolean): string {
	const label = STAT_LABELS[gauge.stat].padEnd(LABEL_WIDTH);
	const bar = paint(barText(gauge), gauge.parts, color);
	const pending = gauge.pending > 0 ? `, digesting ${toWholePoints(gauge.pending)}` : "";
	return `${label} ${bar} ${gauge.points} ${TREND_LABELS[gauge.trend]}${pending}`;
}

export function bodyLogLine(clock: Clock, body: BodyView): string {
	const gauges = body.gauges.map((gauge) => {
		const pending =
			gauge.pending > 0 ? `, digesting ${decimalText(gauge.pending)}` : "";
		const label = STAT_LABELS[gauge.stat].toLowerCase();
		return `${label} ${decimalText(gauge.parts)} (${rateText(gauge)}${pending})`;
	});
	return [dayTimeText(clock), body.name, stateText(body), ...gauges].join(" | ");
}

export function characterLines(
	characters: readonly CharacterView[],
	selected: string | null,
): readonly string[] {
	const current = selected ?? characters[0]?.id;
	const rows = characters.map(({ id, name, activity }) => [
		`${id === current ? "*" : " "} ${id}`,
		name,
		ACTIVITY_LABELS[activity],
	]);
	return alignColumns(rows, "   ");
}

export function itemLines(items: readonly Item[]): readonly string[] {
	const rows = items.map(({ code, name, food, water, minutes }) => [
		code,
		name,
		String(food),
		String(water),
		`${minutes} min`,
	]);
	return alignColumns([["CODE", "NAME", "FOOD", "WATER", "DIGESTS IN"], ...rows], "  ");
}

function alignColumns(rows: readonly (readonly string[])[], gap: string): readonly string[] {
	const widths = (rows[0] ?? []).map((_, column) =>
		Math.max(...rows.map((row) => (row[column] ?? "").length)),
	);
	return rows.map((row) =>
		row
			.map((cell, column) => cell.padEnd(widths[column] ?? 0))
			.join(gap)
			.trimEnd(),
	);
}
