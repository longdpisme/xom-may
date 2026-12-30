// Entry n takes a save file from version n to n + 1. Once on main, an
// entry never changes: files out there already ran it. Add a new one.
export const MIGRATIONS: readonly string[] = [
	`
	CREATE TABLE items (
		code TEXT NOT NULL PRIMARY KEY,
		kind TEXT NOT NULL,
		name TEXT NOT NULL,
		position INTEGER NOT NULL
	) STRICT;

	CREATE TABLE consumables (
		code TEXT NOT NULL PRIMARY KEY
			REFERENCES items (code) ON DELETE CASCADE,
		food_points INTEGER NOT NULL,
		water_points INTEGER NOT NULL,
		minutes INTEGER NOT NULL
	) STRICT;

	CREATE TABLE world (
		id INTEGER NOT NULL PRIMARY KEY CHECK (id = 1),
		time INTEGER NOT NULL
	) STRICT;

	CREATE TABLE characters (
		id TEXT NOT NULL PRIMARY KEY,
		position INTEGER NOT NULL,
		name TEXT NOT NULL,
		activity TEXT NOT NULL,
		food_parts INTEGER NOT NULL,
		water_parts INTEGER NOT NULL,
		energy_parts INTEGER NOT NULL,
		stamina_parts INTEGER NOT NULL
	) STRICT;

	CREATE TABLE digesting (
		character_id TEXT NOT NULL REFERENCES characters (id),
		position INTEGER NOT NULL,
		item TEXT NOT NULL,
		food_parts INTEGER NOT NULL,
		water_parts INTEGER NOT NULL,
		duration INTEGER NOT NULL,
		elapsed INTEGER NOT NULL,
		PRIMARY KEY (character_id, position)
	) STRICT;

	INSERT INTO world (id, time) VALUES (1, 0);
	`,
	// Character ids become numbers. One point is 1000 times more parts than
	// before. Old characters get the fat, muscle and blood of a new one: 30,
	// 30 and 100 points.
	`
	ALTER TABLE characters RENAME TO old_characters;
	ALTER TABLE digesting RENAME TO old_digesting;

	CREATE TABLE characters (
		id INTEGER NOT NULL PRIMARY KEY,
		position INTEGER NOT NULL,
		name TEXT NOT NULL,
		activity TEXT NOT NULL,
		life TEXT NOT NULL,
		life_since INTEGER,
		life_cause TEXT,
		aided INTEGER NOT NULL,
		sleep_start INTEGER NOT NULL,
		asleep_at INTEGER,
		sleep_shifted_at INTEGER
	) STRICT;

	INSERT INTO characters
	SELECT position + 1, position, name, activity,
		'alive', NULL, NULL, 0, 1320, NULL, NULL
	FROM old_characters;

	CREATE TABLE character_vitals (
		character_id INTEGER NOT NULL PRIMARY KEY
			REFERENCES characters (id),
		food_parts INTEGER NOT NULL,
		water_parts INTEGER NOT NULL,
		energy_parts INTEGER NOT NULL,
		stamina_parts INTEGER NOT NULL,
		fat_parts INTEGER NOT NULL,
		muscle_parts INTEGER NOT NULL,
		blood_parts INTEGER NOT NULL,
		dry_units INTEGER NOT NULL
	) STRICT;

	INSERT INTO character_vitals
	SELECT position + 1, food_parts * 1000, water_parts * 1000,
		energy_parts * 1000, stamina_parts * 1000,
		432000000, 432000000, 1440000000, 0
	FROM old_characters;

	CREATE TABLE digesting (
		character_id INTEGER NOT NULL REFERENCES characters (id),
		position INTEGER NOT NULL,
		item TEXT NOT NULL,
		food_parts INTEGER NOT NULL,
		water_parts INTEGER NOT NULL,
		duration INTEGER NOT NULL,
		elapsed INTEGER NOT NULL,
		PRIMARY KEY (character_id, position)
	) STRICT;

	INSERT INTO digesting
	SELECT old_characters.position + 1, old_digesting.position, item,
		old_digesting.food_parts * 1000,
		old_digesting.water_parts * 1000,
		duration, elapsed
	FROM old_digesting
	JOIN old_characters ON old_characters.id = character_id;

	CREATE TABLE injuries (
		character_id INTEGER NOT NULL REFERENCES characters (id),
		id INTEGER NOT NULL,
		part TEXT NOT NULL,
		bleed INTEGER NOT NULL,
		healing_left INTEGER,
		PRIMARY KEY (character_id, id)
	) STRICT;

	DROP TABLE old_digesting;
	DROP TABLE old_characters;
	`,
];
