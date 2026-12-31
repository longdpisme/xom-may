import { type Cell, TURNS, type Turn } from "../items/index.ts";
import {
	type Fields,
	isCount,
	isIntegerBetween,
	isRecord,
} from "../shared/index.ts";
import { isOnPlane } from "../space/index.ts";
import { MAX_THINGS, type Place, type Thing, type Things } from "./things.ts";

export type DecodeThingsResult =
	{ kind: "ok"; things: Things } | { kind: "error"; where: string };

// people: ids of the characters that can hold something.
export function decodeThings(
	data: unknown,
	people: readonly number[],
): DecodeThingsResult {
	if (!Array.isArray(data) || data.length > MAX_THINGS) {
		return { kind: "error", where: "things" };
	}
	const things = data.map((entry) =>
		isRecord(entry) ? decodeThing(entry) : null,
	);
	const known = new Map(
		things.flatMap((thing) =>
			thing === null ? [] : [[thing.id, thing] as const],
		),
	);
	const isSound = (thing: Thing | null, index: number) =>
		thing !== null &&
		things.findIndex((other) => other?.id === thing.id) === index &&
		endsSomewhere(thing, known, people);
	const bad = things.findIndex((thing, index) => !isSound(thing, index));
	return bad === -1
		? { kind: "ok", things: [...known.values()] }
		: { kind: "error", where: `things[${bad}]` };
}

// Not in a missing container, nor in itself over some corners.
function endsSomewhere(
	thing: Thing,
	known: ReadonlyMap<number, Thing>,
	people: readonly number[],
): boolean {
	let { place } = thing;
	for (let depth = 0; depth <= known.size; depth++) {
		if (place.kind !== "inside") {
			return (
				place.kind === "ground" ||
				people.includes(place.by)
			);
		}
		const outer = known.get(place.container);
		if (outer === undefined) {
			return false;
		}
		place = outer.place;
	}
	return false;
}

function decodeThing({ id, item, place }: Fields): Thing | null {
	const decoded = isRecord(place) ? decodePlace(place) : null;
	const valid =
		isIntegerBetween(id, 1, Number.MAX_SAFE_INTEGER) &&
		typeof item === "string" &&
		decoded !== null;
	return valid ? { id, item, place: decoded } : null;
}

function decodePlace(data: Fields): Place | null {
	const { kind, by, container, turn } = data;
	switch (kind) {
		case "held":
			return isCount(by) ? { kind, by } : null;
		case "ground": {
			const at = decodePair(data.at);
			return at !== null && isOnPlane(at)
				? { kind, at }
				: null;
		}
		case "inside": {
			const at = decodePair(data.at);
			return at !== null && isCount(container) && isTurn(turn)
				? { kind, container, at, turn }
				: null;
		}
		default:
			return null;
	}
}

function decodePair(data: unknown): Cell | null {
	return isRecord(data) && isWhole(data.x) && isWhole(data.y)
		? { x: data.x, y: data.y }
		: null;
}

function isWhole(value: unknown): value is number {
	return Number.isSafeInteger(value);
}

export function isTurn(value: unknown): value is Turn {
	return TURNS.some((turn) => turn === value);
}
