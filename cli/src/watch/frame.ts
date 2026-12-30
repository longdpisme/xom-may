import type { Clock, Gauge, Stat } from "@city/core";
import type { BodyView } from "../protocol.ts";
import { barText, paint } from "../text/bar.ts";
import { clockText, STAT_LABELS } from "../text/labels.ts";
import { decimalText, rateText } from "../text/numbers.ts";
import { stateText } from "../text/views.ts";
import { drawChart, MAX_COLUMNS, type Series } from "./chart.ts";

export const MIN_WIDTH = 70;
const LABEL_WIDTH = 8;
const VALUE_WIDTH = 6;
const RATE_WIDTH = 11;
const PENDING_WIDTH = 16;
const BASE_WIDTH = 68;
const CHART_LABELS_WIDTH = 16;
const MIN_CHART_COLUMNS = 10;
const WIDE_CHARACTER = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/;

export type StatSeries = Readonly<Partial<Record<Stat, Series>>>;

export function frameLines(
	clock: Clock,
	body: BodyView,
	series: StatSeries,
	screen: { columns: number; color: boolean },
): readonly string[] {
	// The last column stays free: some terminals wrap when it is filled.
	const room = screen.columns - 1 - BASE_WIDTH - CHART_LABELS_WIDTH;
	const chartColumns = room < MIN_CHART_COLUMNS ? 0 : Math.min(MAX_COLUMNS, room);
	const width = BASE_WIDTH + (chartColumns > 0 ? CHART_LABELS_WIDTH + chartColumns : 0);
	return [
		headerLine(clock, body, width),
		...body.gauges.map((gauge) => {
			const chart = chartText(
				gauge,
				series[gauge.stat],
				chartColumns,
				screen.color,
			);
			return `│ ${gaugeText(gauge, screen.color)}${chart}│`;
		}),
		`└${"─".repeat(width - 2)}┘`,
	];
}

function headerLine(clock: Clock, body: BodyView, width: number): string {
	const right = ` ${clockText(clock)} ─┐`;
	const state = `, ${stateText(body)} `;
	const room = width - right.length - state.length - "┌ ".length;
	const left = `┌ ${fitName(body.name, room)}${state}`;
	return left + "─".repeat(Math.max(0, width - displayWidth(left) - right.length)) + right;
}

function gaugeText(gauge: Gauge, color: boolean): string {
	const pending = gauge.pending > 0 ? `digesting ${decimalText(gauge.pending)}` : "";
	return [
		STAT_LABELS[gauge.stat].padEnd(LABEL_WIDTH),
		paint(barText(gauge), gauge.parts, color),
		` ${decimalText(gauge.parts).padStart(VALUE_WIDTH)}`,
		` ${rateText(gauge).padStart(RATE_WIDTH)}`,
		`  ${pending.padEnd(PENDING_WIDTH)}`,
	].join("");
}

function chartText(
	gauge: Gauge,
	series: Series | undefined,
	columns: number,
	color: boolean,
): string {
	if (columns === 0 || series === undefined) {
		return "";
	}
	const chart = drawChart(series, columns);
	const low = decimalText(chart.low).padStart(VALUE_WIDTH);
	const high = decimalText(chart.high).padStart(VALUE_WIDTH);
	return `  ${low} ${paint(chart.columns, gauge.parts, color)} ${high}`;
}

function fitName(name: string, room: number): string {
	let fitted = name;
	while (displayWidth(fitted) > room) {
		fitted = [...fitted].slice(0, -1).join("");
	}
	return fitted;
}

function displayWidth(text: string): number {
	return [...text].reduce((sum, char) => sum + (WIDE_CHARACTER.test(char) ? 2 : 1), 0);
}
