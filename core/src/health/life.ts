import {
	type Body,
	PARTS_PER_POINT,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./body.ts";

export const CAUSES = ["blood-loss", "thirst", "hunger"] as const;
export type Cause = (typeof CAUSES)[number];

// since: world time in 1/20 seconds.
export type Life =
	| { readonly kind: "alive" }
	| {
			readonly kind: "unconscious";
			readonly since: number;
			readonly cause: Cause;
			readonly aided: boolean;
	  }
	| {
			readonly kind: "dead";
			readonly since: number;
			readonly cause: Cause;
	  };

export const ALIVE: Life = { kind: "alive" };

const FAINT_BLOOD = 60;
const DEADLY_BLOOD = 50;
const WAKE_BLOOD = 65;
const FAINT_DRY = 48 * UNITS_PER_MINUTE;
const DEADLY_DRY = 96 * UNITS_PER_MINUTE;
const FAINT_MUSCLE = 10;
const AIDED_NEEDS = 10 * PARTS_PER_POINT;
const RESPAWN_UNITS = UNITS_PER_MINUTE;

// Only from the numbers, at the end of every tick. A dead one comes
// back alive here, the caller gives the new body.
export function nextLife(life: Life, body: Body, time: number): Life {
	switch (life.kind) {
		case "alive": {
			const cause = faintCause(body);
			return cause === null
				? life
				: {
						kind: "unconscious",
						since: time,
						cause,
						aided: false,
					};
		}
		case "unconscious": {
			const cause = deathCause(body);
			if (cause !== null) {
				return { kind: "dead", since: time, cause };
			}
			return canWake(body, life.aided) ? ALIVE : life;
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

function faintCause(body: Body): Cause | null {
	if (toWholePoints(body.blood) < FAINT_BLOOD) {
		return "blood-loss";
	}
	if (body.dry >= FAINT_DRY) {
		return "thirst";
	}
	const starving =
		isStarving(body) && toWholePoints(body.muscle) < FAINT_MUSCLE;
	return starving ? "hunger" : null;
}

function deathCause(body: Body): Cause | null {
	if (toWholePoints(body.blood) < DEADLY_BLOOD) {
		return "blood-loss";
	}
	if (body.dry >= DEADLY_DRY) {
		return "thirst";
	}
	return isStarving(body) && body.muscle === 0 ? "hunger" : null;
}

// Fat burns first, so it must be gone too.
function isStarving(body: Body): boolean {
	return body.food === 0 && body.fat === 0;
}

function canWake(body: Body, aided: boolean): boolean {
	const needs = aided ? AIDED_NEEDS : 1;
	return (
		toWholePoints(body.blood) >= WAKE_BLOOD &&
		body.food >= needs &&
		body.water >= needs
	);
}
