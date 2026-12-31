import { type Body, isEmpty, PARTS_PER_POINT, toWholePoints } from "./body.ts";
import type { Stats } from "./stats.ts";

// Bones, organs and skin weigh this much per square meter of height.
const FRAME_FACTOR = 8;

export type Physique = "heavy" | "muscular" | "thin" | "average";
export type Condition =
	"hungry" | "thirsty" | "tired" | "exhausted" | "dizzy" | "weak";

export function physique(body: Body, stats: Stats): Physique {
	const fat = toWholePoints(body.fat);
	const muscle = toWholePoints(body.muscle);
	if (fat >= stats.fat.thresholds.heavy) {
		return "heavy";
	}
	if (muscle >= stats.muscle.thresholds.muscular) {
		return "muscular";
	}
	const isThin =
		fat < stats.fat.thresholds.thin ||
		muscle < stats.muscle.thresholds.thin;
	return isThin ? "thin" : "average";
}

// Kilograms, never stored. height: centimeters.
export function weightOf(body: Body, height: number): number {
	const frame = FRAME_FACTOR * (height / 100) ** 2;
	return frame + (body.fat + body.muscle) / PARTS_PER_POINT;
}

export function isDizzy(body: Body, stats: Stats): boolean {
	return toWholePoints(body.blood) < stats.blood.thresholds.dizzy;
}

export function isWeak(body: Body, stats: Stats): boolean {
	return toWholePoints(body.blood) < stats.blood.thresholds.weak;
}

export function isTired(body: Body, stats: Stats): boolean {
	return toWholePoints(body.energy) < stats.energy.thresholds.tired;
}

export function isExhausted(body: Body, stats: Stats): boolean {
	return isEmpty(body, stats, "energy");
}

export function conditions(body: Body, stats: Stats): readonly Condition[] {
	const found: Condition[] = [];
	if (isEmpty(body, stats, "satiety")) {
		found.push("hungry");
	}
	if (isEmpty(body, stats, "hydration")) {
		found.push("thirsty");
	}
	if (isExhausted(body, stats)) {
		found.push("exhausted");
	} else if (isTired(body, stats)) {
		found.push("tired");
	}
	if (isWeak(body, stats)) {
		found.push("weak");
	} else if (isDizzy(body, stats)) {
		found.push("dizzy");
	}
	return found;
}
