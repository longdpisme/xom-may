import { isIntegerBetween } from "../shared/index.ts";

// Rows split by "/", "#" is a cell the item fills: "##/#." is an L.
const SHAPE_PATTERN = /^[#.]+(?:\/[#.]+)*$/;
export const MAX_SIDE = 10;

// Column and row, from the top left.
export type Cell = { readonly x: number; readonly y: number };

export const TURNS = [0, 90, 180, 270] as const;
// Degrees, clockwise.
export type Turn = (typeof TURNS)[number];

export function isShape(text: string): boolean {
	const rows = text.split("/");
	const width = rows[0]?.length ?? 0;
	return (
		SHAPE_PATTERN.test(text) &&
		text.includes("#") &&
		isIntegerBetween(width, 1, MAX_SIDE) &&
		rows.length <= MAX_SIDE &&
		rows.every((row) => row.length === width)
	);
}

export function cellsOf(shape: string, turn: Turn): readonly Cell[] {
	const rows = shape.split("/");
	const cells = rows.flatMap((row, y) =>
		[...row].flatMap((mark, x) => (mark === "#" ? [{ x, y }] : [])),
	);
	const right = (rows[0]?.length ?? 0) - 1;
	const bottom = rows.length - 1;
	return cells.map(({ x, y }) => {
		switch (turn) {
			case 0:
				return { x, y };
			case 90:
				return { x: bottom - y, y: x };
			case 180:
				return { x: right - x, y: bottom - y };
			case 270:
				return { x: y, y: right - x };
			default:
				return turn;
		}
	});
}
