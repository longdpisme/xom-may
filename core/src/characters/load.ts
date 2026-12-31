import { faintOf, pointsOf, type Rating, type Stats } from "../health/index.ts";
import { kilograms } from "../things/index.ts";
import type { Character } from "./character.ts";

type Tables = {
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
};

// Kilograms: one for each point of strength, before the load itself
// takes some away. At least 1, so the weakest can still eat.
export function carryLimit(
	{ body, height }: Character,
	{ stats, ratings }: Tables,
): number {
	return Math.max(
		1,
		pointsOf("strength", body, height, 0, stats, ratings),
	);
}

// Percent of the limit, 0 to 100. Nobody carries lying down.
export function loadOf(
	character: Character,
	grams: number,
	tables: Tables,
): number {
	const { activity, life, body } = character;
	const isLying =
		activity === "sleep" ||
		life.kind === "dead" ||
		faintOf(body, tables.stats) !== null;
	if (grams === 0 || isLying) {
		return 0;
	}
	const share = kilograms(grams) / carryLimit(character, tables);
	return Math.min(100, Math.round(share * 100));
}
