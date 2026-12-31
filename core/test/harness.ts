import {
	advance,
	apply,
	type Character,
	type CharacterCommand,
	createWorld,
	type Item,
	PARTS_PER_POINT,
	parseSettings,
	type Rules,
	type Settings,
	type StatCode,
	type World,
	type WorldEvent,
} from "../src/index.ts";
import { STATS } from "./stats.ts";

export function food(
	code: string,
	name: string,
	points: { food?: number; water?: number },
	minutes: number,
): Item {
	const ability = {
		kind: "consumable",
		food: 0,
		water: 0,
		...points,
		minutes,
	} as const;
	return { code, name, kind: "food", abilities: [ability] };
}

const ITEMS: readonly Item[] = [
	food("banh-mi", "Bánh mì", { food: 30 }, 15),
	food("pho", "Phở", { food: 40 }, 20),
	food("nuoc-loc", "Nước lọc", { water: 30 }, 5),
	food("tra-da", "Trà đá", { water: 25 }, 5),
	food("sua-dau-nanh", "Sữa đậu nành", { food: 10, water: 30 }, 10),
	{ code: "ghe", name: "Ghế", kind: "food", abilities: [] },
];

export function settings(data: object = {}): Settings {
	const result = parseSettings({ tick_rate: 1, ...data });
	if (result.kind === "error") {
		throw new Error(result.error.where);
	}
	return result.value;
}

export const SLOW = settings();
export const RULES: Rules = { items: ITEMS, stats: STATS, settings: SLOW };

export function create(world: World, name: string): World {
	const result = apply(world, RULES, { kind: "create", name });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

export function act(world: World, command: CharacterCommand, id = 1): World {
	const result = apply(world, RULES, { kind: "character", id, command });
	if (result.kind === "error") {
		throw new Error(result.error.kind);
	}
	return result.world;
}

export function errorOf(world: World, command: CharacterCommand): string {
	const result = apply(world, RULES, {
		kind: "character",
		id: 1,
		command,
	});
	return result.kind === "error" ? result.error.kind : "none";
}

export function createError(world: World, name: string): string {
	const result = apply(world, RULES, { kind: "create", name });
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
export const eat = (item: string): CharacterCommand => ({
	kind: "use",
	item,
});
export const move = (
	to: "stand" | "walk" | "run" | "train",
): CharacterCommand => ({
	kind: "move",
	to,
});
export const fresh = create(createWorld(), "Na");
