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

// As many decimals as the stat shows. Away from 0: 0.02 still to come
// is not nothing.
export function pendingText({ pending, decimals }: Gauge): string {
	const scale = 10 ** decimals;
	const steps = Math.ceil((Math.abs(pending) * scale) / PARTS_PER_POINT);
	return `${pending < 0 ? "-" : ""}${(steps / scale).toFixed(decimals)}`;
}
