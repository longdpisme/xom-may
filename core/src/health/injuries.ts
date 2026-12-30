import { PARTS_PER_POINT, UNITS_PER_MINUTE } from "./body.ts";

export const BODY_PARTS = [
	"head",
	"torso",
	"left-arm",
	"right-arm",
	"left-leg",
	"right-leg",
] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export type Care =
	| { readonly kind: "open" }
	| { readonly kind: "bandaged"; readonly left: number };

export type Injury = {
	readonly id: number;
	readonly part: BodyPart;
	// Points of blood a minute while open.
	readonly bleed: number;
	readonly care: Care;
};

export const MAX_BLEED = 20;
export const MAX_INJURIES = 10;
export const HEAL_UNITS = 10 * UNITS_PER_MINUTE;
const BANDAGED_SHARE = 4;

export function addInjury(
	injuries: readonly Injury[],
	part: BodyPart,
	bleed: number,
): readonly Injury[] {
	const id = Math.max(0, ...injuries.map((injury) => injury.id)) + 1;
	return [...injuries, { id, part, bleed, care: { kind: "open" } }];
}

export function bandage(injury: Injury): Injury {
	return injury.care.kind === "open"
		? { ...injury, care: { kind: "bandaged", left: HEAL_UNITS } }
		: injury;
}

// Parts of blood per 1/20 second.
export function bleedRate(injuries: readonly Injury[]): number {
	return injuries.reduce((sum, { bleed, care }) => {
		const full = (bleed * PARTS_PER_POINT) / UNITS_PER_MINUTE;
		return (
			sum +
			(care.kind === "open" ? full : full / BANDAGED_SHARE)
		);
	}, 0);
}

export function heal(
	injuries: readonly Injury[],
	units: number,
): { injuries: readonly Injury[]; healed: readonly Injury[] } {
	if (injuries.length === 0) {
		return { injuries, healed: [] };
	}
	const next = injuries.map(
		(injury): Injury =>
			injury.care.kind === "open"
				? injury
				: {
						...injury,
						care: {
							kind: "bandaged",
							left:
								injury.care
									.left -
								units,
						},
					},
	);
	const isHealed = ({ care }: Injury) =>
		care.kind === "bandaged" && care.left <= 0;
	return {
		injuries: next.filter((injury) => !isHealed(injury)),
		healed: next.filter(isHealed),
	};
}
