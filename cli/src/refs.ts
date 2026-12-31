import { type Cell, isTurn, type ThingRef, type Turn } from "@city/core";

const REF_PATTERN = /^([a-z][a-z0-9_-]*)(?::(\d+))?$/;
const CELL_PATTERN = /^(\d+),(\d+)$/;

// "pho", or "pho:12" for one certain thing. null: neither.
export function parseRef(text: string): ThingRef | null {
	const match = REF_PATTERN.exec(text);
	const [, code, id] = match ?? [];
	return code === undefined
		? null
		: { code, id: id === undefined ? null : Number(id) };
}

// "2,0": column and row, counted from 0.
export function parseCell(text: string): Cell | null {
	const match = CELL_PATTERN.exec(text);
	return match === null
		? null
		: { x: Number(match[1]), y: Number(match[2]) };
}

export function parseTurn(text: string): Turn | null {
	const degrees = Number(text);
	return text !== "" && isTurn(degrees) ? degrees : null;
}
