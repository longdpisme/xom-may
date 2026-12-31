import type { BodyPart } from "../health/index.ts";
import type { Cell, Turn } from "../items/index.ts";
import type { ThingRef } from "../things/index.ts";

// The basic things that can happen to a body. The table builds every
// interaction from them: a new one is a new line, not new code.
export type InteractionEffect =
	| { kind: "none" }
	| { kind: "use_item" }
	// Millimeters.
	| { kind: "push"; distance: number }
	// 1 is a plain punch.
	| { kind: "injure"; force: number }
	| { kind: "revive" }
	| { kind: "move_item"; destination: Destination };

// Where a moved item ends up: in the hands of who does it, at their feet,
// in a container, in the hands of the other one.
export const DESTINATIONS = ["hand", "ground", "inside", "target"] as const;
export type Destination = (typeof DESTINATIONS)[number];

export const EFFECT_KINDS = [
	"none",
	"use_item",
	"push",
	"injure",
	"revive",
	"move_item",
] as const satisfies readonly InteractionEffect["kind"][];

// One line of the table.
export type InteractionRule = {
	readonly code: string;
	readonly name: string;
	// Millimeters.
	readonly range: number;
	// Points used up at once.
	readonly staminaCost: number;
	readonly effect: InteractionEffect;
};

// One character doing one of them.
export type Interaction = {
	readonly code: string;
	// A character id. null: the character itself.
	readonly target: number | null;
	// Only for use_item and move_item.
	readonly item: ThingRef | null;
	// Only for injure. null: the torso.
	readonly part: BodyPart | null;
	// Only for destination inside. at and turn null: the first that fits.
	readonly into: ThingRef | null;
	readonly at: Cell | null;
	readonly turn: Turn | null;
};
