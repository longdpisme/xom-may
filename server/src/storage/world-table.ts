import type { DatabaseSync } from "node:sqlite";
import {
	type Character,
	type DecodeResult,
	decode,
	type World,
} from "@city/core";

export function writeWorld(db: DatabaseSync, world: World): void {
	db.prepare("UPDATE world SET time = ?").run(world.time);
	// Meals first: they point to characters.
	db.exec("DELETE FROM digesting");
	writeCharacters(db, world.characters);
	writeMeals(db, world.characters);
}

// Updates in place: rows that point to a character must survive a save.
function writeCharacters(
	db: DatabaseSync,
	characters: readonly Character[],
): void {
	const upsert = db.prepare(`
		INSERT INTO characters (
			id, position, name, activity,
			food_parts, water_parts, energy_parts, stamina_parts
		)
		VALUES (
			:id, :position, :name, :activity,
			:food, :water, :energy, :stamina
		)
		ON CONFLICT (id) DO UPDATE SET
			position = excluded.position,
			name = excluded.name,
			activity = excluded.activity,
			food_parts = excluded.food_parts,
			water_parts = excluded.water_parts,
			energy_parts = excluded.energy_parts,
			stamina_parts = excluded.stamina_parts
	`);
	for (const [position, character] of characters.entries()) {
		const { id, name, activity, body } = character;
		const { food, water, energy, stamina } = body;
		upsert.run({
			id,
			position,
			name,
			activity,
			food,
			water,
			energy,
			stamina,
		});
	}
	db.prepare(
		"DELETE FROM characters WHERE id NOT IN (SELECT value FROM json_each(?))",
	).run(JSON.stringify(characters.map(({ id }) => id)));
}

function writeMeals(db: DatabaseSync, characters: readonly Character[]): void {
	const insert = db.prepare(`
		INSERT INTO digesting (
			character_id, position, item,
			food_parts, water_parts, duration, elapsed
		)
		VALUES (
			:id, :position, :item,
			:food, :water, :duration, :elapsed
		)
	`);
	for (const { id, body } of characters) {
		for (const [position, meal] of body.digesting.entries()) {
			insert.run({ id, position, ...meal });
		}
	}
}

export function readWorld(db: DatabaseSync): DecodeResult {
	const meals = db
		.prepare(`
			SELECT character_id AS id, item, food_parts AS food,
				water_parts AS water, duration, elapsed
			FROM digesting ORDER BY character_id, position
		`)
		.all();
	const characters = db
		.prepare(`
			SELECT id, name, activity, food_parts AS food,
				water_parts AS water, energy_parts AS energy,
				stamina_parts AS stamina
			FROM characters ORDER BY position
		`)
		.all()
		.map(({ id, name, activity, ...stats }) => ({
			id,
			name,
			activity,
			body: {
				...stats,
				digesting: meals.filter(
					(meal) => meal.id === id,
				),
			},
		}));
	const row = db.prepare("SELECT time FROM world").get();
	return decode({ time: row?.time, characters });
}
