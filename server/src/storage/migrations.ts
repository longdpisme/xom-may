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
];
