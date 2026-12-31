import {
	distance,
	isOnPlane,
	MAX_COORDINATE,
	MM_PER_METER,
} from "../space/index.ts";
import type { Character } from "./character.ts";
import type { Done, EventBody } from "./events.ts";

// x, y: meters. The server moves the character there at its own speed:
// nobody gets to claim a position.
export type GoCommand = { kind: "go"; x: number; y: number };
export type GoError = { kind: "too-far-out"; max: number };

export function go(
	character: Character,
	{ x, y }: GoCommand,
): (Done & { kind: "ok" }) | { kind: "error"; error: GoError } {
	const { activity, position } = character;
	const goal = {
		x: Math.round(x * MM_PER_METER),
		y: Math.round(y * MM_PER_METER),
	};
	if (!isOnPlane(goal)) {
		const error: GoError = {
			kind: "too-far-out",
			max: MAX_COORDINATE,
		};
		return { kind: "error", error };
	}
	if (distance(position, goal) === 0) {
		return { kind: "ok", ...stayHere(character) };
	}
	const to = activity === "run" ? "run" : "walk";
	const events: EventBody[] = [{ kind: "heading", to: goal }];
	if (activity !== to) {
		events.unshift({ kind: "activity", from: activity, to });
	}
	const next: Character = { ...character, activity: to, goal };
	return { kind: "ok", character: next, events };
}

function stayHere(character: Character): Done {
	const { activity } = character;
	return activity === "walk" || activity === "run"
		? {
				character: {
					...character,
					activity: "stand",
					goal: null,
				},
				events: [
					{
						kind: "activity",
						from: activity,
						to: "stand",
					},
				],
			}
		: { character, events: [] };
}
