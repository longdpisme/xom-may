import {
	type Body,
	isEmpty,
	toParts,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";
import type { Stats } from "./stats.ts";

export const CAUSES = ["blood-loss", "thirst", "hunger"] as const;
export type Cause = (typeof CAUSES)[number];

// since: world time in 1/20 seconds.
export type Life =
	| { readonly kind: "alive" }
	| {
			readonly kind: "unconscious";
			readonly since: number;
			readonly cause: Cause;
			readonly reviving: boolean;
	  }
	| {
			readonly kind: "dead";
			readonly since: number;
			readonly cause: Cause;
	  };

export const ALIVE: Life = { kind: "alive" };

const FAINT_DRY = 48 * UNITS_PER_MINUTE;
const DEADLY_DRY = 96 * UNITS_PER_MINUTE;
// Food and water above empty before a helped one wakes.
const REVIVED_POINTS = 10;
const RESPAWN_UNITS = UNITS_PER_MINUTE;

// Only from the numbers, at the end of every tick. A dead one comes
// back alive here, the caller gives the new body.
export function nextLife(
	life: Life,
	body: Body,
	time: number,
	stats: Stats,
): Life {
	switch (life.kind) {
		case "alive": {
			const cause = faintCause(body, stats);
			return cause === null
				? life
				: {
						kind: "unconscious",
						since: time,
						cause,
						reviving: false,
					};
		}
		case "unconscious": {
			const cause = deathCause(body, stats);
			if (cause !== null) {
				return { kind: "dead", since: time, cause };
			}
			return canWake(body, life.reviving, stats)
				? ALIVE
				: life;
		}
		case "dead":
			return time - life.since >= RESPAWN_UNITS
				? ALIVE
				: life;
		default: {
			// Fails type check when a kind has no case.
			const missed: never = life;
			return missed;
		}
	}
}

function faintCause(body: Body, stats: Stats): Cause | null {
	if (toWholePoints(body.blood) < stats.blood.thresholds.faint) {
		return "blood-loss";
	}
	if (body.dry >= FAINT_DRY) {
		return "thirst";
	}
	const starving =
		isStarving(body, stats) &&
		toWholePoints(body.muscle) < stats.muscle.thresholds.faint;
	return starving ? "hunger" : null;
}

function deathCause(body: Body, stats: Stats): Cause | null {
	if (toWholePoints(body.blood) < stats.blood.thresholds.dead) {
		return "blood-loss";
	}
	if (body.dry >= DEADLY_DRY) {
		return "thirst";
	}
	return isStarving(body, stats) && isEmpty(body, stats, "muscle")
		? "hunger"
		: null;
}

// Fat burns first, so it must be gone too.
function isStarving(body: Body, stats: Stats): boolean {
	return isEmpty(body, stats, "food") && isEmpty(body, stats, "fat");
}

function canWake(body: Body, reviving: boolean, stats: Stats): boolean {
	const isReady = (code: "food" | "water") =>
		reviving
			? body[code] >=
				toParts(stats[code].min + REVIVED_POINTS)
			: !isEmpty(body, stats, code);
	return (
		toWholePoints(body.blood) >= stats.blood.thresholds.wake &&
		isReady("food") &&
		isReady("water")
	);
}
