import type { BodyPart } from "../health/index.ts";

// Everything a character can do to another one, or with an item.
// target: a character id. null: the character itself.
export type Interaction =
	| { kind: "use"; item: string; target: number | null }
	| { kind: "touch"; target: number }
	| { kind: "push"; target: number }
	| { kind: "hit"; target: number; part: BodyPart }
	| { kind: "revive"; target: number };

export type InteractionCode = Interaction["kind"];
export const INTERACTION_CODES = [
	"use",
	"touch",
	"push",
	"hit",
	"revive",
] as const satisfies readonly InteractionCode[];

// What is the same for all of them. What each one does is code.
export type InteractionRule = {
	readonly code: InteractionCode;
	readonly name: string;
	// Millimeters.
	readonly range: number;
	// Points used up at once.
	readonly staminaCost: number;
};

export type InteractionRules = Readonly<
	Record<InteractionCode, InteractionRule>
>;
