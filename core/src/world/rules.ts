import type { Rating, Stats } from "../health/index.ts";
import type { InteractionRule } from "../interactions/index.ts";
import type { Item } from "../items/index.ts";
import type { Settings } from "./settings.ts";

// The fixed data that commands and ticks read.
export type Rules = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly interactions: readonly InteractionRule[];
	readonly settings: Settings;
};

// With the range check off, everything reaches everywhere.
export function reachingInteractions({
	interactions,
	settings,
}: Rules): readonly InteractionRule[] {
	return settings.checks.range
		? interactions
		: interactions.map((rule) => ({
				...rule,
				range: Number.POSITIVE_INFINITY,
			}));
}
