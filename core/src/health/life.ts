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

// The only state that is stored: the dead must stay dead until the
// hospital, whatever the numbers say. since: world time in 1/20 seconds.
export type Life =
	| { readonly kind: "alive" }
	| {
			readonly kind: "dead";
			readonly since: number;
			readonly cause: Cause;
	  };

export const ALIVE: Life = { kind: "alive" };

// cause null: back over every threshold, first aid is not done yet.
export type Faint = {
	readonly cause: Cause | null;
	readonly reviving: boolean;
};

const FAINT_DRY = 48 * UNITS_PER_MINUTE;
const DEADLY_DRY = 96 * UNITS_PER_MINUTE;
const RESPAWN_UNITS = UNITS_PER_MINUTE;
// Satiety and hydration above empty when first aid is done.
const REVIVED_POINTS = 10;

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
			const cause = deathCause(body, stats);
			return cause === null
				? life
				: { kind: "dead", since: time, cause };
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

// null: awake. Never stored, always read from the numbers.
export function faintOf(body: Body, stats: Stats): Faint | null {
	const cause = faintCause(body, stats);
	const { reviving } = body;
	return cause === null && !reviving ? null : { cause, reviving };
}

export function needsAid(body: Body, stats: Stats): boolean {
	const isLow = (code: "satiety" | "hydration") =>
		body[code] < toParts(stats[code].min + REVIVED_POINTS);
	return (
		toWholePoints(body.blood) < stats.blood.thresholds.wake ||
		isLow("satiety") ||
		isLow("hydration")
	);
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
	return isEmpty(body, stats, "satiety") && isEmpty(body, stats, "fat");
}
