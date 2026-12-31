import {
	ACTIVITIES,
	bleedOf,
	type Cause,
	type Clock,
	consumableOf,
	EFFECT_CODES,
	type Gauge,
	type Injury,
	type Item,
	type Stat,
	type Trend,
	toWholePoints,
	UNITS_PER_MINUTE,
	unreachable,
} from "@city/core";
import type { BodyView, CharacterView } from "@city/protocol";
import {
	ACTIVITY_LABELS,
	CAUSE_LABELS,
	dayTimeText,
	PART_LABELS,
	padName,
	sleepWindowText,
} from "@city/protocol";
import { barText } from "./bar.ts";
import { decimalText, rateText, withUnit } from "./numbers.ts";

const TREND_LABELS: Readonly<Record<Trend, string>> = {
	up: "rising",
	down: "falling",
	still: "steady",
};

export function stateText({ activity, life, faint }: CharacterView): string {
	switch (life.kind) {
		case "alive":
			return faint === null
				? ACTIVITY_LABELS[activity]
				: faintText(faint.cause);
		case "dead":
			return `dead from ${CAUSE_LABELS[life.cause]}`;
		default:
			return unreachable(life);
	}
}

function faintText(cause: Cause | null): string {
	return cause === null
		? "unconscious"
		: `unconscious from ${CAUSE_LABELS[cause]}`;
}

export function signsText(body: BodyView): string {
	return [body.physique, ...body.conditions].join(", ");
}

export function sizeText({ height, weight }: BodyView): string {
	return `${height} cm, ${weight.toFixed(1)} kg`;
}

export function windowText(body: BodyView): string {
	return `sleep window ${sleepWindowText(body.sleepStart)}`;
}

export function bodyLines(body: BodyView): readonly string[] {
	const width = Math.max(...body.gauges.map(({ name }) => name.length));
	return [
		`${body.name}, ${stateText(body)}${body.faint?.reviving ? ", being revived" : ""}`,
		signsText(body),
		`${sizeText(body)}, ${windowText(body)}`,
		...body.gauges.map((gauge) => gaugeLine(gauge, width)),
		...body.injuries.map(injuryLine),
	];
}

export function injuryListLines(body: BodyView): readonly string[] {
	return body.injuries.length > 0
		? body.injuries.map(injuryLine)
		: [`${body.name}: no injuries.`];
}

function injuryLine(injury: Injury): string {
	const { id, part, care } = injury;
	const start = `Injury ${id}: ${PART_LABELS[part]}`;
	const bleeding = `bleeding ${bleedOf(injury)}/min`;
	switch (care.kind) {
		case "open":
			return `${start}, ${bleeding}`;
		case "bandaged": {
			const minutes = Math.ceil(care.left / UNITS_PER_MINUTE);
			return `${start}, bandaged, ${bleeding}, heals in ${minutes} min`;
		}
		default:
			return unreachable(care);
	}
}

function gaugeLine(gauge: Gauge, width: number): string {
	const label = gauge.name.padEnd(width);
	const pending =
		gauge.pending > 0
			? `, digesting ${toWholePoints(gauge.pending)}`
			: "";
	const trend = TREND_LABELS[gauge.trend];
	const value = withUnit(gauge.points, gauge.unit);
	return `${label} ${barText(gauge)} ${value} ${trend}${pending}`;
}

export function bodyLogLine(clock: Clock, body: BodyView): string {
	const gauges = body.gauges.map((gauge) => {
		const pending =
			gauge.pending > 0
				? `, digesting ${decimalText(gauge.pending)}`
				: "";
		const value = withUnit(decimalText(gauge.parts), gauge.unit);
		const change = `${rateText(gauge)}${pending}`;
		return `${gauge.name.toLowerCase()} ${value} (${change})`;
	});
	return [
		dayTimeText(clock),
		padName(body.name),
		stateText(body),
		signsText(body),
		sizeText(body),
		...gauges,
	].join(" | ");
}

export function characterLines(
	characters: readonly CharacterView[],
	selected: number | null,
): readonly string[] {
	const current = selected ?? characters[0]?.id;
	const rows = characters.map((character) => [
		`${character.id === current ? "*" : " "} ${character.id}`,
		character.name,
		stateText(character),
	]);
	return alignColumns(rows, "   ");
}

export function itemLines(items: readonly Item[]): readonly string[] {
	const rows = items.map((item) => {
		const consumable = consumableOf(item);
		const effect =
			consumable === undefined
				? ["-", "-", "-", "-", "-"]
				: [
						consumable.action,
						...EFFECT_CODES.map((code) =>
							String(
								consumable
									.effects[
									code
								],
							),
						),
						`${consumable.minutes} min`,
					];
		const size = [`${item.weight} kg`, `${item.volume} l`];
		return [item.code, item.name, item.kind, ...size, ...effect];
	});
	return alignColumns(
		[
			[
				"CODE",
				"NAME",
				"KIND",
				"WEIGHT",
				"VOLUME",
				"ACTION",
				...EFFECT_CODES.map((code) =>
					code.toUpperCase(),
				),
				"DIGESTS IN",
			],
			...rows,
		],
		"  ",
	);
}

export function statLines(stats: readonly Stat[]): readonly string[] {
	const rows = stats.map((stat) => [
		stat.code,
		stat.name,
		stat.unit,
		stat.enabled ? `${stat.min}-${stat.max}` : "off",
		String(stat.start),
		...ACTIVITIES.map((activity) => String(stat.rates[activity])),
		Object.entries(stat.thresholds)
			.map(([code, points]) => `${code} ${points}`)
			.join(", "),
	]);
	const activities = ACTIVITIES.map((name) => name.toUpperCase());
	return alignColumns(
		[
			[
				"CODE",
				"NAME",
				"UNIT",
				"RANGE",
				"START",
				...activities,
				"THRESHOLDS",
			],
			...rows,
		],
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
