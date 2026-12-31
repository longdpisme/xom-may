import type { Character, Rules, World } from "@city/core";
import type { CharRef } from "@city/protocol";
import type { History } from "./history.ts";

type Pace = { kind: "running" } | { kind: "paused" };

export type Game = {
	readonly rules: Rules;
	readonly world: World;
	readonly speed: number;
	readonly pace: Pace;
	readonly history: History;
};

type Found =
	| { kind: "ok"; character: Character }
	| { kind: "error"; error: { kind: "unknown-character"; id: number } };

export function findCharacter(game: Game, char: CharRef): Found {
	const { characters } = game.world;
	const character =
		char === null
			? characters[0]
			: characters.find((entry) => entry.id === char);
	return character === undefined
		? {
				kind: "error",
				error: {
					kind: "unknown-character",
					id: char ?? 0,
				},
			}
		: { kind: "ok", character };
}
