import type { Stats } from "../health/index.ts";
import { unreachable } from "../shared/index.ts";
import {
	distance,
	doorBetween,
	isInside,
	MM_PER_METER,
	placeOf,
	type Space,
} from "../space/index.ts";
import type { Character } from "./character.ts";
import { payStamina } from "./effort.ts";
import type { EventBody } from "./events.ts";

// x, y: meters. The server moves the character there at its own speed:
// nobody gets to claim a position.
export type TravelCommand =
	{ kind: "go"; x: number; y: number } | { kind: "enter"; place: string };

export type TravelError =
	| { kind: "outside"; width: number; height: number }
	| { kind: "unknown-place"; code: string }
	| { kind: "no-door"; to: string }
	| { kind: "no-stamina" }
	| TooFar;

// Millimeters. target: a name, null for a door.
export type TooFar = {
	kind: "too-far";
	target: string | null;
	distance: number;
	range: number;
};

type TravelResult =
	| { kind: "ok"; character: Character; events: readonly EventBody[] }
	| { kind: "error"; error: TravelError };

export function travel(
	character: Character,
	command: TravelCommand,
	{ space, stats }: { readonly space: Space; readonly stats: Stats },
): TravelResult {
	switch (command.kind) {
		case "go":
			return go(character, command, space);
		case "enter":
			return enter(character, command.place, space, stats);
		default:
			return unreachable(command);
	}
}

function go(
	character: Character,
	{ x, y }: Extract<TravelCommand, { kind: "go" }>,
	space: Space,
): TravelResult {
	const { activity, position } = character;
	const place = placeOf(space, position.place);
	if (place === undefined) {
		return fail({ kind: "unknown-place", code: position.place });
	}
	const goal = {
		x: Math.round(x * MM_PER_METER),
		y: Math.round(y * MM_PER_METER),
	};
	// Also refuses NaN.
	if (!isInside(goal, place)) {
		const { width, height } = place;
		return fail({ kind: "outside", width, height });
	}
	if (distance(position, goal) === 0) {
		return { kind: "ok", character, events: [] };
	}
	const to = activity === "run" ? "run" : "walk";
	const events: EventBody[] = [{ kind: "heading", to: goal }];
	if (activity !== to) {
		events.unshift({ kind: "activity", from: activity, to });
	}
	const next: Character = { ...character, activity: to, goal };
	return { kind: "ok", character: next, events };
}

function enter(
	character: Character,
	to: string,
	space: Space,
	stats: Stats,
): TravelResult {
	const { position } = character;
	if (placeOf(space, to) === undefined) {
		return fail({ kind: "unknown-place", code: to });
	}
	const door = doorBetween(space, position.place, to);
	const back = doorBetween(space, to, position.place);
	if (door === undefined || back === undefined) {
		return fail({ kind: "no-door", to });
	}
	const { range, stamina } = space.actions.enter;
	const away = distance(position, door);
	if (away > range) {
		return fail({
			kind: "too-far",
			target: null,
			distance: away,
			range,
		});
	}
	const paid = payStamina(character, stamina, stats);
	if (paid === null) {
		return fail({ kind: "no-stamina" });
	}
	const next: Character = {
		...paid.character,
		position: { place: to, x: back.x, y: back.y },
		goal: null,
		activity: "stand",
	};
	return {
		kind: "ok",
		character: next,
		events: [{ kind: "entered", place: to }, ...paid.events],
	};
}

function fail(error: TravelError): { kind: "error"; error: TravelError } {
	return { kind: "error", error };
}
