import type { DatabaseSync } from "node:sqlite";
import {
	type Character,
	type DecodeResult,
	decode,
	type Life,
	type Space,
	STAT_CODES,
	type Stats,
	unreachable,
	type World,
} from "@city/core";

export function writeWorld(db: DatabaseSync, world: World): void {
	db.prepare("UPDATE world SET time = ?").run(world.time);
	// First: these rows point to characters.
	db.exec(`
		DELETE FROM meal_effects;
		DELETE FROM meals;
		DELETE FROM injuries;
		DELETE FROM character_stats;
	`);
	writeCharacters(db, world.characters);
	writeStats(db, world.characters);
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
			id, position, name, height, activity,
			life, life_since, life_cause, reviving,
			sleep_start, asleep_at, sleep_shifted_at, dry_units,
			racing_units, place, x, y, goal_x, goal_y
		)
		VALUES (
			:id, :position, :name, :height, :activity,
			:life, :since, :cause, :reviving,
			:start, :asleepAt, :shiftedAt, :dry,
			:racing, :place, :x, :y, :goalX, :goalY
		)
		ON CONFLICT (id) DO UPDATE SET
			position = excluded.position,
			name = excluded.name,
			height = excluded.height,
			activity = excluded.activity,
			life = excluded.life,
			life_since = excluded.life_since,
			life_cause = excluded.life_cause,
			reviving = excluded.reviving,
			sleep_start = excluded.sleep_start,
			asleep_at = excluded.asleep_at,
			sleep_shifted_at = excluded.sleep_shifted_at,
			dry_units = excluded.dry_units,
			racing_units = excluded.racing_units,
			place = excluded.place,
			x = excluded.x,
			y = excluded.y,
			goal_x = excluded.goal_x,
			goal_y = excluded.goal_y
	`);
	for (const [position, character] of characters.entries()) {
		upsert.run({ position, ...characterColumns(character) });
	}
	db.prepare(
		"DELETE FROM characters WHERE id NOT IN (SELECT value FROM json_each(?))",
	).run(JSON.stringify(characters.map(({ id }) => id)));
}

function characterColumns(character: Character) {
	const { id, name, height, activity, life, body } = character;
	const { position, goal } = character;
	return {
		id,
		name,
		height,
		activity,
		...position,
		goalX: goal?.x ?? null,
		goalY: goal?.y ?? null,
		...lifeColumns(life),
		...body.rhythm,
		dry: body.dry,
		racing: body.racing,
		reviving: Number(body.reviving),
	};
}

function lifeColumns(life: Life) {
	switch (life.kind) {
		case "alive":
			return { life: life.kind, since: null, cause: null };
		case "dead": {
			const { kind, since, cause } = life;
			return { life: kind, since, cause };
		}
		default:
			return unreachable(life);
	}
}

function writeStats(db: DatabaseSync, characters: readonly Character[]): void {
	const insert = db.prepare(`
		INSERT INTO character_stats (character_id, stat_id, parts)
		SELECT ?, id, ? FROM stats WHERE code = ?
	`);
	for (const { id, body } of characters) {
		for (const code of STAT_CODES) {
			insert.run(id, body[code], code);
		}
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
	const insertMeal = db.prepare(`
		INSERT INTO meals (
			character_id, position, item, duration, elapsed
		)
		VALUES (:id, :position, :item, :duration, :elapsed)
	`);
	const insertEffect = db.prepare(`
		INSERT INTO meal_effects (
			character_id, meal, position, stat_id, mode, amount
		)
		SELECT :id, :meal, :position, id, :mode, :amount
		FROM stats WHERE code = :stat
	`);
	for (const { id, body } of characters) {
		for (const [
			meal,
			{ effects, ...columns },
		] of body.meals.entries()) {
			insertMeal.run({ id, position: meal, ...columns });
			for (const [position, effect] of effects.entries()) {
				insertEffect.run({
					id,
					meal,
					position,
					...effect,
				});
			}
		}
	}
}

export function readWorld(
	db: DatabaseSync,
	stats: Stats,
	space: Space,
): DecodeResult {
	const row = db.prepare("SELECT time FROM world").get();
	return decode(
		{ time: row?.time, characters: readCharacters(db) },
		stats,
		space,
	);
}

function readCharacters(db: DatabaseSync) {
	const values = readStatValues(db);
	const meals = readMeals(db);
	const injuries = readInjuries(db);
	return db
		.prepare(`
			SELECT id, name, height, activity, life, life_since AS since,
				life_cause AS cause, reviving,
				sleep_start AS start, asleep_at AS asleepAt,
				sleep_shifted_at AS shiftedAt,
				dry_units AS dry, racing_units AS racing,
				place, x, y, goal_x, goal_y
			FROM characters
			ORDER BY position
		`)
		.all()
		.map((row) => ({
			id: row.id,
			name: row.name,
			height: row.height,
			position: row,
			goal:
				row.goal_x === null && row.goal_y === null
					? null
					: { x: row.goal_x, y: row.goal_y },
			activity: row.activity,
			life: {
				kind: row.life,
				since: row.since,
				cause: row.cause,
			},
			body: {
				...values.get(row.id),
				dry: row.dry,
				racing: row.racing,
				reviving: toBoolean(row.reviving),
				meals: meals.filter(({ id }) => id === row.id),
				injuries: injuries.filter(
					(injury) => injury.owner === row.id,
				),
				rhythm: row,
			},
		}));
}

// By character, then by the code of the stat.
function readStatValues(db: DatabaseSync) {
	const values = new Map<unknown, Record<string, unknown>>();
	const rows = db
		.prepare(`
			SELECT character_id AS id, code, parts
			FROM character_stats JOIN stats ON stats.id = stat_id
		`)
		.all();
	for (const { id, code, parts } of rows) {
		const known = values.get(id) ?? {};
		values.set(id, { ...known, [String(code)]: parts });
	}
	return values;
}

function readMeals(db: DatabaseSync) {
	const effects = db
		.prepare(`
			SELECT character_id AS id, meal, code AS stat, mode, amount
			FROM meal_effects JOIN stats ON stats.id = stat_id
			ORDER BY character_id, meal, meal_effects.position
		`)
		.all();
	return db
		.prepare(`
			SELECT character_id AS id, position, item, duration, elapsed
			FROM meals ORDER BY character_id, position
		`)
		.all()
		.map((row) => ({
			...row,
			id: row.id,
			effects: effects.filter(
				({ id, meal }) =>
					id === row.id && meal === row.position,
			),
		}));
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
