import type { Effect } from "../health/index.ts";

// How it looks to use one. For the GUI, the rules are the same.
export const ITEM_ACTIONS = ["eat", "drink"] as const;
export type ItemAction = (typeof ITEM_ACTIONS)[number];

export type Consumable = {
	readonly kind: "consumable";
	readonly action: ItemAction;
	readonly effects: readonly Effect[];
	readonly minutes: number;
};

// What an item can do. One item may have several.
export type Ability = Consumable;

export const ITEM_KINDS = ["food", "drink"] as const;
// The main group, for sorting and display. Never decides what it can do.
export type ItemKind = (typeof ITEM_KINDS)[number];

export type Item = {
	readonly code: string;
	readonly name: string;
	readonly kind: ItemKind;
	// Kilograms.
	readonly weight: number;
	// Liters.
	readonly volume: number;
	// Uses of a new one. null: does not wear out.
	readonly durabilityMax: number | null;
	readonly abilities: readonly Ability[];
};

export function consumableOf(item: Item): Consumable | undefined {
	return item.abilities.find((ability) => ability.kind === "consumable");
}
