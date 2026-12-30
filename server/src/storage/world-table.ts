import type { DatabaseSync } from "node:sqlite";
import {
	type Character,
	type DecodeResult,
	decode,
	type Life,
	unreachable,
	type World,
} from "@city/core";

export function writeWorld(db: DatabaseSync, world: World): void {
	db.prepare("UPDATE world SET time = ?").run(world.time);
	// First: these rows point to characters.
	db.exec(`
		DELETE FROM digesting;
		DELETE FROM injuries;
		DELETE FROM character_vitals;
	`);
	writeCharacters(db, world.characters);
	writeVitals(db, world.characters);
	writeMeals(db, world.characters);
	writeInjuries(db, world.characters);
}

// Updates in place: rows that point to a character must survive a save.
function writeCharacters(
	db: DatabaseSync,
	characters: readonly Character[],
): void {
	const upsert = db.prepare(`
		INSERT INTO characters (
			id, position, name, activity,
			life, life_since, life_cause, aided,
			sleep_start, asleep_at, sleep_shifted_at
		)
		VALUES (
			:id, :position, :name, :activity,
			:life, :since, :cause, :aided,
			:start, :asleepAt, :shiftedAt
		)
		ON CONFLICT (id) DO UPDATE SET
			position = excluded.position,
			name = excluded.name,
			activity = excluded.activity,
			life = excluded.life,
			life_since = excluded.life_since,
			life_cause = excluded.life_cause,
			aided = excluded.aided,
			sleep_start = excluded.sleep_start,
			asleep_at = excluded.asleep_at,
			sleep_shifted_at = excluded.sleep_shifted_at
	`);
	for (const [position, character] of characters.entries()) {
		const { id, name, activity, life, body } = character;
		upsert.run({
			id,
			position,
			name,
			activity,
			...lifeColumns(life),
			...body.rhythm,
		});
	}
	db.prepare(
		"DELETE FROM characters WHERE id NOT IN (SELECT value FROM json_each(?))",
	).run(JSON.stringify(characters.map(({ id }) => id)));
}

function lifeColumns(life: Life) {
	switch (life.kind) {
		case "alive":
			return {
				life: life.kind,
				since: null,
				cause: null,
				aided: 0,
			};
		case "unconscious":
		case "dead": {
			const { kind, since, cause } = life;
			const aided = kind === "unconscious" && life.aided;
			return {
				life: kind,
				since,
				cause,
				aided: Number(aided),
			};
		}
		default:
			return unreachable(life);
	}
}

function writeVitals(db: DatabaseSync, characters: readonly Character[]): void {
	const insert = db.prepare(`
		INSERT INTO character_vitals (
			character_id, food_parts, water_parts, energy_parts,
			stamina_parts, fat_parts, muscle_parts, blood_parts,
			dry_units
		)
		VALUES (
			:id, :food, :water, :energy,
			:stamina, :fat, :muscle, :blood,
			:dry
		)
	`);
	for (const { id, body } of characters) {
		const { digesting, injuries, rhythm, ...vitals } = body;
		insert.run({ id, ...vitals });
	}
}

function writeInjuries(
	db: DatabaseSync,
	characters: readonly Character[],
): void {
	const insert = db.prepare(`
		INSERT INTO injuries (
			character_id, id, part, bleed, healing_left
		)
		VALUES (?, ?, ?, ?, ?)
	`);
	for (const character of characters) {
		for (const injury of character.body.injuries) {
			const { id, part, bleed, care } = injury;
			const left = care.kind === "open" ? null : care.left;
			insert.run(character.id, id, part, bleed, left);
		}
	}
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
	const row = db.prepare("SELECT time FROM world").get();
	return decode({ time: row?.time, characters: readCharacters(db) });
}

function readCharacters(db: DatabaseSync) {
	const meals = readMeals(db);
	const injuries = readInjuries(db);
	return db
		.prepare(`
			SELECT id, name, activity, life, life_since AS since,
				life_cause AS cause, aided,
				sleep_start AS start, asleep_at AS asleepAt,
				sleep_shifted_at AS shiftedAt,
				food_parts AS food, water_parts AS water,
				energy_parts AS energy,
				stamina_parts AS stamina,
				fat_parts AS fat, muscle_parts AS muscle,
				blood_parts AS blood, dry_units AS dry
			FROM characters
			LEFT JOIN character_vitals ON character_id = id
			ORDER BY position
		`)
		.all()
		.map((row) => ({
			id: row.id,
			name: row.name,
			activity: row.activity,
			life: {
				kind: row.life,
				since: row.since,
				cause: row.cause,
				aided: toBoolean(row.aided),
			},
			body: {
				...row,
				digesting: meals.filter(
					({ id }) => id === row.id,
				),
				injuries: injuries.filter(
					(injury) => injury.owner === row.id,
				),
				rhythm: row,
			},
		}));
}

function readMeals(db: DatabaseSync) {
	return db
		.prepare(`
			SELECT character_id AS id, item, food_parts AS food,
				water_parts AS water, duration, elapsed
			FROM digesting ORDER BY character_id, position
		`)
		.all();
}

function readInjuries(db: DatabaseSync) {
	return db
		.prepare(`
			SELECT character_id AS owner, id, part, bleed,
				healing_left AS left
			FROM injuries ORDER BY character_id, id
		`)
		.all()
		.map(({ owner, id, part, bleed, left }) => ({
			owner,
			id,
			part,
			bleed,
			care:
				left === null
					? { kind: "open" }
					: { kind: "bandaged", left },
		}));
}

// SQLite has no booleans. Anything else stays as it is, for the decoder
// to refuse.
function toBoolean(value: unknown): unknown {
	return value === 0 || value === 1 ? value === 1 : value;
}
