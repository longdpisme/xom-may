import { type Body, toWholePoints } from "./body.ts";

export type Physique = "heavy" | "muscular" | "thin" | "average";
export type Condition = "hungry" | "thirsty" | "tired" | "dizzy" | "weak";

const LARGE = 60;
const SMALL = 15;
const DIZZY = 85;
const WEAK = 70;

export function physique(body: Body): Physique {
	const fat = toWholePoints(body.fat);
	const muscle = toWholePoints(body.muscle);
	if (fat >= LARGE) {
		return "heavy";
	}
	if (muscle >= LARGE) {
		return "muscular";
	}
	return fat < SMALL || muscle < SMALL ? "thin" : "average";
}

export function isDizzy(body: Body): boolean {
	return toWholePoints(body.blood) < DIZZY;
}

export function isWeak(body: Body): boolean {
	return toWholePoints(body.blood) < WEAK;
}

export function conditions(body: Body): readonly Condition[] {
	const found: Condition[] = [];
	if (body.food === 0) {
		found.push("hungry");
	}
	if (body.water === 0) {
		found.push("thirsty");
	}
	if (body.energy === 0) {
		found.push("tired");
	}
	if (isDizzy(body)) {
		found.push(isWeak(body) ? "weak" : "dizzy");
	}
	return found;
}
