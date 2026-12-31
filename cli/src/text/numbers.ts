import { type Gauge, PARTS_PER_POINT } from "@city/core";

const DECIMALS = 100;

// Extra digits are cut, not rounded: the bar next to it already rounds up.
export function decimalText(parts: number): string {
	const hundredths = Math.trunc((parts * DECIMALS) / PARTS_PER_POINT);
	return (hundredths / DECIMALS).toFixed(2);
}

export function rateText({ perMinute }: Gauge): string {
	return `${perMinute > 0 ? "+" : ""}${decimalText(perMinute)}/min`;
}

// "80%" but "12 kg".
export function withUnit(value: number | string, unit: string): string {
	return unit === "%" ? `${value}%` : `${value} ${unit}`;
}
