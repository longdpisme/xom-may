import type { Rating, Stats } from "../health/index.ts";
import type { InteractionRule } from "../interactions/index.ts";
import type { Item } from "../items/index.ts";
import type { Things } from "../things/index.ts";
import type { ActError } from "./act.ts";
import type { Done, EventBody } from "./events.ts";

export type InteractError =
	| {
			kind: "unknown-interaction";
			code: string;
			known: readonly string[];
	  }
	// Missing where the effect needs it, or given where it does not.
	| { kind: "needs-item"; interaction: string }
	| { kind: "needs-into"; interaction: string }
	| { kind: "takes-no"; what: Extra; interaction: string }
	| { kind: "unknown-item"; code: string }
	| { kind: "out-of-reach"; item: string }
	| { kind: "not-usable"; item: string }
	| { kind: "not-empty"; item: string }
	| { kind: "full"; item: string }
	| { kind: "on-self" }
	| { kind: "needs-target"; interaction: string }
	// Millimeters.
	| { kind: "too-far"; target: string; distance: number; range: number }
	| { kind: "target-dead"; target: string }
	| { kind: "target-not-awake"; target: string }
	| { kind: "target-awake"; target: string }
	| MoveError
	| ActError;

export type Extra = "item" | "part" | "into" | "at" | "rot";

// Why a thing cannot go there. Names, and kilograms.
export type MoveError =
	| { kind: "hands-full"; person: string; max: number }
	| { kind: "too-heavy"; person: string; total: number; max: number }
	| { kind: "too-heavy-inside"; item: string; total: number; max: number }
	| { kind: "not-container"; item: string }
	| { kind: "inside-itself"; item: string }
	| { kind: "no-room"; item: string };

export type InteractContext = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly interactions: readonly InteractionRule[];
	readonly things: Things;
	// Game minutes since the start of the world.
	readonly minute: number;
};

export type Outcome<T> =
	| ({ readonly kind: "ok" } & T)
	| { readonly kind: "error"; readonly error: InteractError };

// What an effect did to the target and to the things around.
export type Effected = Done & {
	readonly things: Things;
	// Item codes, for the event log.
	readonly item: string | null;
	readonly into: string | null;
};

export function fail(error: InteractError): {
	kind: "error";
	error: InteractError;
} {
	return { kind: "error", error };
}

export function done(
	character: Done["character"],
	events: readonly EventBody[] = [],
): Outcome<Done> {
	return { kind: "ok", character, events };
}
