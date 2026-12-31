import { type Character, decodeCharacter } from "../characters/index.ts";
import type { Stats } from "../health/index.ts";
import { isCount, isRecord } from "../shared/index.ts";
import { decodeThings } from "../things/index.ts";
import { MAX_CHARACTERS } from "./commands.ts";
import type { World } from "./world.ts";

export type DecodeResult =
	{ kind: "ok"; world: World } | { kind: "error"; where: string };

// Plain data in, from wherever the server keeps it.
export function decode(data: unknown, stats: Stats): DecodeResult {
	if (!isRecord(data)) {
		return { kind: "error", where: "world" };
	}
	const { time, characters, things } = data;
	if (!isCount(time)) {
		return { kind: "error", where: "time" };
	}
	if (!Array.isArray(characters) || characters.length > MAX_CHARACTERS) {
		return { kind: "error", where: "characters" };
	}
	const decoded: Character[] = [];
	for (const [index, entry] of characters.entries()) {
		const character = decodeCharacter(entry, time, stats);
		if (
			character === null ||
			decoded.some((other) => other.id === character.id)
		) {
			return { kind: "error", where: `characters[${index}]` };
		}
		decoded.push(character);
	}
	const placed = decodeThings(
		things,
		decoded.map(({ id }) => id),
	);
	return placed.kind === "error"
		? placed
		: {
				kind: "ok",
				world: {
					time,
					characters: decoded,
					things: placed.things,
				},
			};
}
