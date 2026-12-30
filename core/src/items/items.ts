export type Consumable = {
	readonly kind: "consumable";
	readonly food: number;
	readonly water: number;
	readonly minutes: number;
};

// What an item can do. One item may have several.
export type Ability = Consumable;

export const ITEM_KINDS = ["food"] as const;
// The main group, for sorting and display. Never decides what it can do.
export type ItemKind = (typeof ITEM_KINDS)[number];

export type Item = {
	readonly code: string;
	readonly name: string;
	readonly kind: ItemKind;
	readonly abilities: readonly Ability[];
};

export function consumableOf(item: Item): Consumable | undefined {
	return item.abilities.find((ability) => ability.kind === "consumable");
}
