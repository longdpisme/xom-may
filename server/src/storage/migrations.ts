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
	// One point is 1000 times more parts than before. Old characters get
	// the fat, muscle and blood of a new one: 30, 30 and 100 points.
	`
	CREATE TABLE character_vitals (
		character_id TEXT NOT NULL PRIMARY KEY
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
	SELECT id, food_parts * 1000, water_parts * 1000,
		energy_parts * 1000, stamina_parts * 1000,
		432000000, 432000000, 1440000000, 0
	FROM characters;

	ALTER TABLE characters DROP COLUMN food_parts;
	ALTER TABLE characters DROP COLUMN water_parts;
	ALTER TABLE characters DROP COLUMN energy_parts;
	ALTER TABLE characters DROP COLUMN stamina_parts;
	ALTER TABLE characters ADD COLUMN life TEXT NOT NULL DEFAULT 'alive';
	ALTER TABLE characters ADD COLUMN life_since INTEGER;
	ALTER TABLE characters ADD COLUMN life_cause TEXT;
	ALTER TABLE characters ADD COLUMN aided INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE characters ADD COLUMN sleep_start INTEGER NOT NULL DEFAULT 1320;
	ALTER TABLE characters ADD COLUMN asleep_at INTEGER;
	ALTER TABLE characters ADD COLUMN sleep_shifted_at INTEGER;

	UPDATE digesting SET
		food_parts = food_parts * 1000,
		water_parts = water_parts * 1000;

	CREATE TABLE injuries (
		character_id TEXT NOT NULL REFERENCES characters (id),
		id INTEGER NOT NULL,
		part TEXT NOT NULL,
		bleed INTEGER NOT NULL,
		healing_left INTEGER,
		PRIMARY KEY (character_id, id)
	) STRICT;
	`,
];
