import {
	type Clock,
	consumableOf,
	type Gauge,
	type Item,
	type Trend,
	toWholePoints,
} from "@city/core";
import type { BodyView, CharacterView } from "@city/protocol";
import {
	ACTIVITY_LABELS,
	dayTimeText,
	padName,
	STAT_LABELS,
	statName,
} from "@city/protocol";
import { barText } from "./bar.ts";
import { decimalText, rateText } from "./numbers.ts";

const TREND_LABELS: Readonly<Record<Trend, string>> = {
	up: "rising",
	down: "falling",
	still: "steady",
};
const LABEL_WIDTH = 7;

export function stateText(body: BodyView): string {
	const activity = ACTIVITY_LABELS[body.activity];
	return body.tired ? `${activity}, tired` : activity;
}

export function bodyLines(body: BodyView): readonly string[] {
	return [
		`${body.name}, ${stateText(body)}`,
		...body.gauges.map(gaugeLine),
	];
}

function gaugeLine(gauge: Gauge): string {
	const label = STAT_LABELS[gauge.stat].padEnd(LABEL_WIDTH);
	const pending =
		gauge.pending > 0
			? `, digesting ${toWholePoints(gauge.pending)}`
			: "";
	const trend = TREND_LABELS[gauge.trend];
	return `${label} ${barText(gauge)} ${gauge.points} ${trend}${pending}`;
}

export function bodyLogLine(clock: Clock, body: BodyView): string {
	const gauges = body.gauges.map((gauge) => {
		const pending =
			gauge.pending > 0
				? `, digesting ${decimalText(gauge.pending)}`
				: "";
		const value = decimalText(gauge.parts);
		const change = `${rateText(gauge)}${pending}`;
		return `${statName(gauge.stat)} ${value} (${change})`;
	});
	return [
		dayTimeText(clock),
		padName(body.name),
		stateText(body),
		...gauges,
	].join(" | ");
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
	const rows = items.map((item) => {
		const consumable = consumableOf(item);
		const effect =
			consumable === undefined
				? ["-", "-", "-"]
				: [
						String(consumable.food),
						String(consumable.water),
						`${consumable.minutes} min`,
					];
		return [item.code, item.name, ...effect];
	});
	return alignColumns(
		[["CODE", "NAME", "FOOD", "WATER", "DIGESTS IN"], ...rows],
		"  ",
	);
}

function alignColumns(
	rows: readonly (readonly string[])[],
	gap: string,
): readonly string[] {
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
