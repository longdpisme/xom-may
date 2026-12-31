import {
	ACTIVITIES,
	bleedOf,
	type Cause,
	type Clock,
	consumableOf,
	containerOf,
	type Gauge,
	type Injury,
	type Stat,
	type Trend,
	UNITS_PER_MINUTE,
	unreachable,
} from "@city/core";
import type { BodyView, CharacterView, ItemView } from "@city/protocol";
import {
	ACTIVITY_LABELS,
	CAUSE_LABELS,
	dayTimeText,
	effectsText,
	lengthText,
	PART_LABELS,
	padName,
	pointText,
	type Response,
	sleepWindowText,
} from "@city/protocol";
import { barText } from "./bar.ts";
import { decimalText, pendingText, rateText } from "./numbers.ts";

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

export function sizeText(body: BodyView): string {
	return [
		`${body.height}cm`,
		`${body.weight.toFixed(1)}kg`,
		`BMI ${body.bmi.toFixed(1)}`,
		`${body.fatPercent.toFixed(1)}% body fat`,
	].join(", ");
}

export function ratingsText({ ratings }: BodyView): string {
	return ratings
		.map(({ name, points }) => `${name.toLowerCase()} ${points}`)
		.join(", ");
}

export function windowText(body: BodyView): string {
	return `sleep window ${sleepWindowText(body.sleepStart)}`;
}

export function carryingText({
	carried,
	carryLimit,
}: Pick<BodyView, "carried" | "carryLimit">): string {
	return `carrying ${kgText(carried)} of at most ${kgText(carryLimit)}`;
}

export function kgText(weight: number): string {
	return `${Number(weight.toFixed(2))}kg`;
}

export function bodyLines(body: BodyView): readonly string[] {
	const width = Math.max(...body.gauges.map(({ name }) => name.length));
	return [
		`${body.name}, ${stateText(body)}${body.faint?.reviving ? ", being revived" : ""}`,
		signsText(body),
		sizeText(body),
		ratingsText(body),
		windowText(body),
		...(body.carried > 0 ? [carryingText(body)] : []),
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
			return `${start}, bandaged, ${bleeding}, heals in ${minutes}min`;
		}
		default:
			return unreachable(care);
	}
}

function gaugeLine(gauge: Gauge, width: number): string {
	const label = gauge.name.padEnd(width);
	const pending =
		gauge.pending === 0
			? ""
			: `, digesting ${pendingText(gauge)}${gauge.unit}`;
	const trend = TREND_LABELS[gauge.trend];
	const value = `${gauge.points.toFixed(gauge.decimals)}${gauge.unit}`;
	return `${label} ${barText(gauge)} ${value} ${trend}${pending}`;
}

export function bodyLogLine(clock: Clock, body: BodyView): string {
	const gauges = body.gauges.map((gauge) => {
		const pending =
			gauge.pending === 0
				? ""
				: `, digesting ${decimalText(gauge.pending)}`;
		const value = `${decimalText(gauge.parts)}${gauge.unit}`;
		const change = `${rateText(gauge)}${pending}`;
		return `${gauge.name.toLowerCase()} ${value} (${change})`;
	});
	return [
		dayTimeText(clock),
		padName(body.name),
		stateText(body),
		signsText(body),
		sizeText(body),
		ratingsText(body),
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

export function positionLines({
	character,
	position,
	people,
}: Extract<Response, { kind: "position" }>): readonly string[] {
	const rows = people.map((person) => [
		`${person.id}`,
		person.name,
		pointText(person.position),
		lengthText(person.distance),
		person.inReach.join(", ") || "-",
	]);
	const header = ["ID", "NAME", "POSITION", "DISTANCE", "IN REACH"];
	return [
		`${character.name}, ${stateText(character)}, at ${pointText(position)}`,
		...alignColumns([header, ...rows], "  "),
	];
}

export function itemLines(items: readonly ItemView[]): readonly string[] {
	const rows = items.map((item) => {
		const usage = consumableOf(item);
		return [
			item.code,
			item.name,
			item.kind,
			`${item.weight}kg`,
			`${item.volume}l`,
			item.shape,
			holdsText(item),
			usage?.action ?? "-",
			usage === undefined ? "-" : `${usage.digestTime}min`,
			effectsText(item.effects),
		];
	});
	return alignColumns(
		[
			[
				"CODE",
				"NAME",
				"KIND",
				"WEIGHT",
				"VOLUME",
				"SHAPE",
				"HOLDS",
				"ACTION",
				"DIGESTS IN",
				"EFFECTS",
			],
			...rows,
		],
		"  ",
	);
}

function holdsText(item: ItemView): string {
	const box = containerOf(item);
	return box === undefined
		? "-"
		: `${box.width}x${box.height}, ${box.maxLoad}kg`;
}

export function statLines(stats: readonly Stat[]): readonly string[] {
	const rows = stats.map(({ unit, ...stat }) => [
		stat.code,
		stat.name,
		stat.enabled ? `${stat.min}-${stat.max}${unit}` : "off",
		`${stat.start}${unit}`,
		...ACTIVITIES.map(
			(activity) => `${stat.rates[activity]}${unit}`,
		),
		`${stat.pull}%`,
		Object.entries(stat.thresholds)
			.map(([code, points]) => `${code} ${points}${unit}`)
			.join(", "),
	]);
	const activities = ACTIVITIES.map((name) => name.toUpperCase());
	return alignColumns(
		[
			[
				"CODE",
				"NAME",
				"RANGE",
				"START",
				...activities,
				"PULL",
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
