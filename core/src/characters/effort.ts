import { exert, type Stats } from "../health/index.ts";
import type { Character } from "./character.ts";
import type { EventBody } from "./events.ts";

export type Done = {
	readonly character: Character;
	readonly events: readonly EventBody[];
};

// null: not enough stamina.
export function payStamina(
	character: Character,
	points: number,
	stats: Stats,
): Done | null {
	const tired = exert(character.body, points, stats);
	return tired === null
		? null
		: {
				character: { ...character, body: tired.body },
				events: tired.emptied.map((stat) => ({
					kind: "empty" as const,
					stat,
				})),
			};
}
