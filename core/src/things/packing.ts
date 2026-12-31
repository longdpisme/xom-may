import {
	type Cell,
	type Container,
	cellsOf,
	type Item,
	TURNS,
	type Turn,
} from "../items/index.ts";
import type { Thing, Things } from "./things.ts";
import { insideOf, itemOf } from "./tree.ts";

export type Spot = { readonly at: Cell; readonly turn: Turn };
// null: the game picks.
export type Wish = { readonly at: Cell | null; readonly turn: Turn | null };

// The cells one thing fills in the container around it.
export function filledCells(
	items: readonly Item[],
	{ item, place }: Thing,
): readonly Cell[] {
	return place.kind === "inside"
		? cellsAt(itemOf(items, item).shape, place)
		: [];
}

// null: no room. Things already inside stay where they are.
export function findSpot(
	things: Things,
	items: readonly Item[],
	thing: Thing,
	box: { readonly id: number } & Pick<Container, "width" | "height">,
	wish: Wish,
): Spot | null {
	const taken = new Set(
		insideOf(things, box.id)
			.filter(({ id }) => id !== thing.id)
			.flatMap((other) => filledCells(items, other))
			.map(keyOf),
	);
	const { shape } = itemOf(items, thing.item);
	const fits = (spot: Spot) =>
		cellsAt(shape, spot).every(
			(cell) =>
				cell.x >= 0 &&
				cell.y >= 0 &&
				cell.x < box.width &&
				cell.y < box.height &&
				!taken.has(keyOf(cell)),
		);
	return candidates(box, wish).find(fits) ?? null;
}

// Row by row from the top left, unturned first.
function candidates(
	{ width, height }: Pick<Container, "width" | "height">,
	{ at, turn }: Wish,
): readonly Spot[] {
	if (at !== null) {
		return [{ at, turn: turn ?? 0 }];
	}
	const turns = turn === null ? TURNS : [turn];
	const corners = Array.from({ length: width * height }, (_, index) => ({
		x: index % width,
		y: Math.floor(index / width),
	}));
	return turns.flatMap((each) =>
		corners.map((corner) => ({ at: corner, turn: each })),
	);
}

function cellsAt(shape: string, { at, turn }: Spot): readonly Cell[] {
	return cellsOf(shape, turn).map(({ x, y }) => ({
		x: at.x + x,
		y: at.y + y,
	}));
}

function keyOf({ x, y }: Cell): string {
	return `${x},${y}`;
}
