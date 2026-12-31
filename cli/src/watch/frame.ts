import type { Clock, Gauge, StatCode } from "@city/core";
import type { BodyView } from "@city/protocol";
import { clockText, displayWidth } from "@city/protocol";
import { barText } from "../text/bar.ts";
import { decimalText, rateText } from "../text/numbers.ts";
import {
	ratingsText,
	signsText,
	sizeText,
	stateText,
	windowText,
} from "../text/views.ts";
import { drawChart, MAX_COLUMNS, type Series } from "./chart.ts";

export const MIN_WIDTH = 77;
const LABEL_WIDTH = 12;
const VALUE_WIDTH = 6;
const UNIT_WIDTH = 3;
const RATE_WIDTH = 11;
const PENDING_WIDTH = 16;
const BASE_WIDTH = 75;
const CHART_LABELS_WIDTH = 16;
const MIN_CHART_COLUMNS = 10;

export type StatSeries = Readonly<Partial<Record<StatCode, Series>>>;

// series is null in the compact style: no chart.
export function frameLines(
	clock: Clock,
	body: BodyView,
	series: StatSeries | null,
	columns: number,
): readonly string[] {
	// The last column stays free: some terminals wrap when it is filled.
	const room = columns - 1 - BASE_WIDTH - CHART_LABELS_WIDTH;
	const hasChart = series !== null && room >= MIN_CHART_COLUMNS;
	const chartColumns = hasChart ? Math.min(MAX_COLUMNS, room) : 0;
	const width =
		BASE_WIDTH +
		(chartColumns > 0 ? CHART_LABELS_WIDTH + chartColumns : 0);
	return [
		headerLine(clock, body, width),
		textLine(signsText(body), "", width),
		textLine(sizeText(body), "", width),
		textLine(ratingsText(body), windowText(body), width),
		...body.gauges.map((gauge) => {
			const chart = chartText(
				series?.[gauge.stat],
				chartColumns,
			);
			return `│ ${gaugeText(gauge)}${chart}│`;
		}),
		`└${"─".repeat(width - 2)}┘`,
	];
}

function headerLine(clock: Clock, body: BodyView, width: number): string {
	const right = ` ${clockText(clock)} ─┐`;
	const state = `, ${stateText(body)} `;
	const room = width - right.length - state.length - "┌ ".length;
	const left = `┌ ${fitName(body.name, room)}${state}`;
	return (
		left +
		"─".repeat(
			Math.max(0, width - displayWidth(left) - right.length),
		) +
		right
	);
}

function textLine(left: string, right: string, width: number): string {
	const room = width - "│ ".length - " │".length;
	const isLong = left.length > room;
	const shown = isLong ? `${left.slice(0, room - 1)}…` : left;
	return `│ ${shown}${right.padStart(room - shown.length)} │`;
}

function gaugeText(gauge: Gauge): string {
	const pending =
		gauge.pending === 0
			? ""
			: `digesting ${decimalText(gauge.pending)}`;
	return [
		fitName(gauge.name, LABEL_WIDTH - 1).padEnd(LABEL_WIDTH),
		barText(gauge),
		` ${decimalText(gauge.parts).padStart(VALUE_WIDTH)}`,
		gauge.unit.padEnd(UNIT_WIDTH),
		` ${rateText(gauge).padStart(RATE_WIDTH)}`,
		`  ${pending.padEnd(PENDING_WIDTH)}`,
	].join("");
}

function chartText(series: Series | undefined, columns: number): string {
	if (columns === 0 || series === undefined) {
		return "";
	}
	const chart = drawChart(series, columns);
	const low = decimalText(chart.low).padStart(VALUE_WIDTH);
	const high = decimalText(chart.high).padStart(VALUE_WIDTH);
	return `  ${low} ${chart.columns} ${high}`;
}

function fitName(name: string, room: number): string {
	let fitted = name;
	while (fitted !== "" && displayWidth(fitted) > room) {
		fitted = [...fitted].slice(0, -1).join("");
	}
	return fitted;
}
