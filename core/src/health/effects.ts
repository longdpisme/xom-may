import type { Effect, Stats } from "./stats.ts";

// One effect of an item, ready to show.
export type EffectView = Effect & {
	readonly name: string;
	readonly unit: string;
};

export function viewEffects(
	effects: readonly Effect[],
	stats: Stats,
): readonly EffectView[] {
	return effects.map((effect) => {
		const { name, unit } = stats[effect.stat];
		return { ...effect, name, unit };
	});
}
