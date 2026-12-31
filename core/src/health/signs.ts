import { type Body, isEmpty, PARTS_PER_POINT, shownPoints } from "./body.ts";
import type { StatCode, Stats } from "./stats.ts";

// Bones, organs and skin weigh this much per square meter of height.
const FRAME_FACTOR = 8;

// Centimeters.
export const STANDARD_HEIGHT = 165;

export type Physique = "heavy" | "muscular" | "thin" | "average";
export type Condition =
	| "hungry"
	| "thirsty"
	| "tired"
	| "exhausted"
	| "dizzy"
	| "weak"
	| Ailment;
// Worth an event when it starts and when it ends.
export const AILMENTS = [
	"drunk",
	"sick",
	"overheated",
	"cold",
	"smelly",
] as const;
export type Ailment = (typeof AILMENTS)[number];

export function physique(body: Body, stats: Stats): Physique {
	const fat = shownPoints(body, stats, "fat");
	const muscle = shownPoints(body, stats, "muscle");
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

export function fatPercentOf(body: Body, height: number): number {
	const fat = body.fat / PARTS_PER_POINT;
	return (100 * fat) / weightOf(body, height);
}

// Body mass index.
export function bmiOf(body: Body, height: number): number {
	return weightOf(body, height) / (height / 100) ** 2;
}

export function isDizzy(body: Body, stats: Stats): boolean {
	return (
		shownPoints(body, stats, "blood") <
			stats.blood.thresholds.dizzy ||
		shownPoints(body, stats, "heart_rate") >=
			stats.heart_rate.thresholds.dizzy
	);
}

export function isWeak(body: Body, stats: Stats): boolean {
	return shownPoints(body, stats, "blood") < stats.blood.thresholds.weak;
}

export function isTired(body: Body, stats: Stats): boolean {
	return (
		shownPoints(body, stats, "energy") <
		stats.energy.thresholds.tired
	);
}

export function isExhausted(body: Body, stats: Stats): boolean {
	return isEmpty(body, stats, "energy");
}

export function has(body: Body, stats: Stats, ailment: Ailment): boolean {
	const shown = (code: StatCode) => shownPoints(body, stats, code);
	switch (ailment) {
		case "drunk":
			return (
				shown("alcohol") >=
				stats.alcohol.thresholds.drunk
			);
		case "sick":
			return shown("toxin") >= stats.toxin.thresholds.sick;
		case "overheated":
			return (
				shown("temperature") >=
				stats.temperature.thresholds.overheated
			);
		case "cold":
			return (
				shown("temperature") <
				stats.temperature.thresholds.cold
			);
		case "smelly":
			return (
				shown("hygiene") <
				stats.hygiene.thresholds.smelly
			);
		default: {
			// Fails type check when an ailment has no case.
			const missed: never = ailment;
			return missed;
		}
	}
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
	return [...found, ...AILMENTS.filter((sign) => has(body, stats, sign))];
}
