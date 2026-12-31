import {
	bmiOf,
	type Character,
	carriedWeight,
	carryLimit,
	clock,
	conditions,
	currentGauges,
	currentLoad,
	faintOf,
	fatPercentOf,
	kilograms,
	peopleAround,
	physique,
	type Rules,
	ratingsOf,
	thingsAround,
	weightOf,
} from "@city/core";
import type {
	BodyView,
	CharacterView,
	CharRef,
	Response,
} from "@city/protocol";
import { findCharacter, type Game } from "./state.ts";

export function viewBodies(game: Game, chars: readonly CharRef[]): Response {
	const bodies: BodyView[] = [];
	for (const char of chars) {
		const found = findCharacter(game, char);
		if (found.kind === "error") {
			return found;
		}
		bodies.push(toBodyView(found.character, game));
	}
	return {
		kind: "bodies",
		clock: clock(game.world, game.rules.settings.clock),
		tickRate: game.rules.settings.tickRate,
		bodies,
	};
}

export function viewPosition(game: Game, char: CharRef): Response {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return found;
	}
	const { character } = found;
	return {
		kind: "position",
		character: toCharacterView(character, game.rules),
		position: character.position,
		people: peopleAround(game.world, character, game.rules),
	};
}

export function viewThings(game: Game, char: CharRef): Response {
	const found = findCharacter(game, char);
	if (found.kind === "error") {
		return found;
	}
	const { character } = found;
	const { world, rules } = game;
	return {
		kind: "things",
		character: toCharacterView(character, rules),
		...carrying(character, game),
		...thingsAround(world, character, rules.items),
	};
}

function carrying(character: Character, { world, rules }: Game) {
	return {
		carried: kilograms(
			carriedWeight(world.things, rules.items, character.id),
		),
		carryLimit: carryLimit(character, rules),
	};
}

export function toCharacterView(
	character: Character,
	{ stats }: Rules,
): CharacterView {
	const { id, name, activity, life, body } = character;
	const faint = life.kind === "dead" ? null : faintOf(body, stats);
	return { id, name, activity, life, faint };
}

function toBodyView(character: Character, game: Game): BodyView {
	const { body } = character;
	const { world, rules } = game;
	return {
		...toCharacterView(character, game.rules),
		physique: physique(body, rules.stats),
		conditions: conditions(body, rules.stats),
		height: character.height,
		weight: weightOf(body, character.height),
		fatPercent: fatPercentOf(body, character.height),
		bmi: bmiOf(body, character.height),
		...carrying(character, game),
		ratings: ratingsOf(
			body,
			character.height,
			currentLoad(world, rules, character),
			rules.stats,
			rules.ratings,
		),
		sleepStart: body.rhythm.start,
		gauges: currentGauges(world, rules, character),
		injuries: body.injuries,
	};
}
