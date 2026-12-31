import {
	advance,
	apply,
	type Character,
	type CharacterCommand,
	type Command,
	createWorld,
	DEFAULT_HEIGHT,
	type Effect,
	type Interaction,
	type Item,
	PARTS_PER_POINT,
	parseSettings,
	type Rules,
	type Settings,
	type StatCode,
	type ThingRef,
	type World,
	type WorldEvent,
} from "../src/index.ts";
import { INTERACTIONS, RATINGS, STATS } from "./stats.ts";

const SIZE = { weight: 1, volume: 1, durabilityMax: null, shape: "#" };

export function food(
	code: string,
	name: string,
	points: Partial<Record<StatCode, number>>,
	minutes: number,
): Item {
	const effects = Object.entries(points).map(
		([stat, amount]): Effect => ({
			stat: stat as StatCode,
			mode: "add",
			amount,
		}),
	);
	const ability = {
		kind: "consumable",
		action: "eat",
		effects,
		digestTime: minutes,
	} as const;
	return { ...SIZE, code, name, kind: "food", abilities: [ability] };
}

const item = (code: string, shape: string, weight: number): Item => ({
	code,
	name: code,
	kind: "tool",
	weight,
	volume: 1,
	durabilityMax: null,
	shape,
	abilities: [],
});
const box = (code: string, width: number, height: number, maxLoad: number) => ({
	...item(code, "##", 1),
	abilities: [{ kind: "container", width, height, maxLoad } as const],
});
const ITEMS: readonly Item[] = [
	food("banh_mi", "Bánh mì", { satiety: 30 }, 15),
	food("pho", "Phở", { satiety: 40 }, 20),
	food("water", "Nước lọc", { hydration: 30 }, 5),
	food("iced_tea", "Trà đá", { hydration: 25 }, 5),
	food("soy_milk", "Sữa đậu nành", { satiety: 10, hydration: 30 }, 10),
	food("milk_coffee", "Cà phê sữa", { hydration: 15, energy: 10 }, 10),
	{ ...SIZE, code: "ghe", name: "Ghế", kind: "food", abilities: [] },
	item("ell", "##/#.", 1),
	item("tee", "###/.#.", 1),
	item("dot", "#", 0.1),
	item("brick", "#", 1.5),
	item("rock", "#", 30),
	box("bag", 3, 3, 40),
	box("pouch", 2, 1, 2),
];

export function settings(data: object = {}): Settings {
	const result = parseSettings({ tick_rate: 1, ...data });
	if (result.kind === "error") {
		throw new Error(result.error.where);
	}
	return result.value;
}

export const SLOW = settings();
export const RULES: Rules = {
	items: ITEMS,
	stats: STATS,
	ratings: RATINGS,
	interactions: INTERACTIONS,
	settings: SLOW,
};

export function create(
	world: World,
	name: string,
	height = DEFAULT_HEIGHT,
): World {
	const result = apply(world, RULES, { kind: "create", name, height });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

export type Doing = CharacterCommand | Interaction;

export function run(world: World, doing: Doing, id = 1, rules = RULES) {
	const ready = "kind" in doing ? world : stock(world, doing, id);
	const command: Command =
		"kind" in doing
			? { kind: "character", id, command: doing }
			: { kind: "interact", id, interaction: doing };
	return apply(ready, rules, command);
}

export function make(world: World, item: string, id = 1): World {
	const result = apply(world, RULES, { kind: "create-item", id, item });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

// Whoever uses something the world lacks gets it in hand first.
export function stock(world: World, doing: Interaction, id = 1): World {
	const { code, item } = doing;
	const isMissing =
		code === "use" &&
		RULES.items.some((entry) => entry.code === item?.code) &&
		!world.things.some((thing) => thing.item === item?.code);
	return isMissing && item !== null ? make(world, item.code, id) : world;
}

// "pho" or "pho:12".
export function ref(text: string): ThingRef {
	const [code = "", id] = text.split(":");
	return { code, id: id === undefined ? null : Number(id) };
}

export function act(world: World, doing: Doing, id = 1): World {
	const result = run(world, doing, id);
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

export function errorOf(world: World, doing: Doing): string {
	const result = run(world, doing);
	return result.kind === "error" ? result.error.kind : "none";
}

export function createError(world: World, name: string): string {
	const result = apply(world, RULES, {
		kind: "create",
		name,
		height: DEFAULT_HEIGHT,
	});
	return result.kind === "error" ? result.error.kind : "none";
}

export function wait(world: World, seconds: number): World {
	return advance(world, RULES, seconds).world;
}

export function character(world: World, id = 1): Character {
	const found = world.characters.find((entry) => entry.id === id);
	if (found === undefined) {
		throw new Error(String(id));
	}
	return found;
}

export function points(world: World, stat: StatCode, id = 1): number {
	return character(world, id).body[stat] / PARTS_PER_POINT;
}

export function set(
	world: World,
	stats: Partial<Record<StatCode, number>>,
): World {
	return Object.entries(stats).reduce(
		(next, [stat, value]) =>
			act(next, {
				kind: "set",
				stat: stat as StatCode,
				points: value,
			}),
		world,
	);
}

export const kinds = (events: readonly WorldEvent[]) =>
	events.map((event) => event.body.kind);
export const NOTHING_ELSE = {
	target: null,
	item: null,
	part: null,
	into: null,
	at: null,
	turn: null,
} as const;
export const eat = (item: string): Interaction => ({
	...NOTHING_ELSE,
	code: "use",
	item: ref(item),
});
export const move = (
	to: "stand" | "walk" | "run" | "train",
): CharacterCommand => ({
	kind: "move",
	to,
});
export const fresh = create(createWorld(), "Na");
