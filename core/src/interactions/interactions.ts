import type { BodyPart } from "../health/index.ts";

// The basic things that can happen to a body. The table builds every
// interaction from them: a new one is a new line, not new code.
export type InteractionEffect =
	| { kind: "none" }
	| { kind: "use_item" }
	// Millimeters.
	| { kind: "push"; distance: number }
	// 1 is a plain punch.
	| { kind: "injure"; force: number }
	| { kind: "revive" };

export const EFFECT_KINDS = [
	"none",
	"use_item",
	"push",
	"injure",
	"revive",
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
	// Only for use_item.
	readonly item: string | null;
	// Only for injure. null: the torso.
	readonly part: BodyPart | null;
};
