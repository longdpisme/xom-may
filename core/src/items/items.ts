import type { Effect } from "../health/index.ts";

// How it looks to use one. For the GUI, the rules are the same.
export const ITEM_ACTIONS = ["eat", "drink"] as const;
export type ItemAction = (typeof ITEM_ACTIONS)[number];

export type Consumable = {
	readonly kind: "consumable";
	readonly action: ItemAction;
	readonly effects: readonly Effect[];
	// Minutes.
	readonly digestTime: number;
};

// A grid that other things are packed into.
export type Container = {
	readonly kind: "container";
	// Cells.
	readonly width: number;
	readonly height: number;
	// Kilograms.
	readonly maxLoad: number;
};

// What an item can do. One item may have several.
export type Ability = Consumable | Container;

export type Item = {
	readonly code: string;
	readonly name: string;
	// The main group, any code, for sorting and display. Never decides
	// what the item can do.
	readonly kind: string;
	// Kilograms.
	readonly weight: number;
	// Liters.
	readonly volume: number;
	// Uses of a new one. null: does not wear out.
	readonly durabilityMax: number | null;
	// See shape.ts. One cell is about 10 cm.
	readonly shape: string;
	readonly abilities: readonly Ability[];
};

export function consumableOf(item: Item): Consumable | undefined {
	return item.abilities.find((ability) => ability.kind === "consumable");
}

export function containerOf(item: Item): Container | undefined {
	return item.abilities.find((ability) => ability.kind === "container");
}
