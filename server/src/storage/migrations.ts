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
	// Character ids become numbers. One point is 1000 times more parts
	// than before. Old characters get the fat, muscle and blood of a new
	// one: 30, 30 and 100 points.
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
	// Stats become a table, and characters point to it. The rows here only
	// give the old values a stat to point to, the CSV files fill in the
	// rest. Items get a number inside, and are loaded again.
	`
	DROP TABLE consumables;
	DROP TABLE items;

	CREATE TABLE items (
		id INTEGER NOT NULL PRIMARY KEY,
		code TEXT NOT NULL UNIQUE,
		kind TEXT NOT NULL,
		name TEXT NOT NULL,
		position INTEGER NOT NULL
	) STRICT;

	CREATE TABLE consumables (
		item_id INTEGER NOT NULL PRIMARY KEY
			REFERENCES items (id) ON DELETE CASCADE,
		food_points INTEGER NOT NULL,
		water_points INTEGER NOT NULL,
		minutes INTEGER NOT NULL
	) STRICT;

	CREATE TABLE stats (
		id INTEGER NOT NULL PRIMARY KEY,
		code TEXT NOT NULL UNIQUE,
		position INTEGER NOT NULL,
		name TEXT NOT NULL,
		enabled INTEGER NOT NULL,
		min INTEGER NOT NULL,
		max INTEGER NOT NULL,
		start INTEGER NOT NULL,
		respawn INTEGER,
		stand REAL NOT NULL,
		walk REAL NOT NULL,
		run REAL NOT NULL,
		sleep REAL NOT NULL,
		train REAL NOT NULL
	) STRICT;

	INSERT INTO stats
	SELECT key + 1, value, key, value, 1, 0, 100, 0, NULL, 0, 0, 0, 0, 0
	FROM json_each('["food", "water", "energy", "stamina",
		"fat", "muscle", "blood"]');

	CREATE TABLE thresholds (
		stat_id INTEGER NOT NULL REFERENCES stats (id),
		code TEXT NOT NULL,
		points INTEGER NOT NULL,
		PRIMARY KEY (stat_id, code)
	) STRICT;

	CREATE TABLE character_stats (
		character_id INTEGER NOT NULL REFERENCES characters (id),
		stat_id INTEGER NOT NULL REFERENCES stats (id),
		parts INTEGER NOT NULL,
		PRIMARY KEY (character_id, stat_id)
	) STRICT;

	INSERT INTO character_stats
	SELECT character_id, stats.id, CASE code
		WHEN 'food' THEN food_parts
		WHEN 'water' THEN water_parts
		WHEN 'energy' THEN energy_parts
		WHEN 'stamina' THEN stamina_parts
		WHEN 'fat' THEN fat_parts
		WHEN 'muscle' THEN muscle_parts
		WHEN 'blood' THEN blood_parts
	END
	FROM character_vitals CROSS JOIN stats;

	ALTER TABLE characters ADD COLUMN dry_units INTEGER NOT NULL DEFAULT 0;
	UPDATE characters SET dry_units = (
		SELECT dry_units FROM character_vitals WHERE character_id = id
	);
	DROP TABLE character_vitals;

	ALTER TABLE characters RENAME COLUMN aided TO reviving;
	ALTER TABLE digesting RENAME TO meals;
	`,
	// Fainting is read from the stats now, only death is stored.
	`
	UPDATE characters
	SET life = 'alive', life_since = NULL, life_cause = NULL
	WHERE life = 'unconscious';
	`,
	// Food and water become what they fill. Fat and muscle become
	// kilograms: 0 to 100 points were 0 to 40 kg of fat and 13 to 63 kg
	// of muscle, so everyone keeps their shape. Items are loaded again.
	`
	UPDATE stats SET code = 'satiety' WHERE code = 'food';
	UPDATE stats SET code = 'hydration' WHERE code = 'water';
	ALTER TABLE stats ADD COLUMN unit TEXT NOT NULL DEFAULT '%';

	UPDATE character_stats SET parts = parts * 2 / 5
	WHERE stat_id = (SELECT id FROM stats WHERE code = 'fat');
	UPDATE character_stats SET parts = parts / 2 + 187200000
	WHERE stat_id = (SELECT id FROM stats WHERE code = 'muscle');

	ALTER TABLE characters ADD COLUMN height INTEGER NOT NULL DEFAULT 165;

	ALTER TABLE meals RENAME COLUMN food_parts TO satiety_parts;
	ALTER TABLE meals RENAME COLUMN water_parts TO hydration_parts;
	ALTER TABLE meals ADD COLUMN energy_parts INTEGER NOT NULL DEFAULT 0;

	DROP TABLE consumables;
	DROP TABLE items;

	CREATE TABLE items (
		id INTEGER NOT NULL PRIMARY KEY,
		code TEXT NOT NULL UNIQUE,
		kind TEXT NOT NULL,
		name TEXT NOT NULL,
		position INTEGER NOT NULL,
		weight REAL NOT NULL,
		volume REAL NOT NULL,
		durability_max INTEGER
	) STRICT;

	CREATE TABLE consumables (
		item_id INTEGER NOT NULL PRIMARY KEY
			REFERENCES items (id) ON DELETE CASCADE,
		action TEXT NOT NULL,
		satiety INTEGER NOT NULL,
		hydration INTEGER NOT NULL,
		energy INTEGER NOT NULL,
		digest_min INTEGER NOT NULL
	) STRICT;
	`,
	`
	ALTER TABLE stats ADD COLUMN decimals INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE stats ADD COLUMN pull INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE characters
		ADD COLUMN racing_units INTEGER NOT NULL DEFAULT 0;

	INSERT INTO stats (
		code, position, name, enabled, min, max, start,
		stand, walk, run, sleep, train
	)
	VALUES
		('heart_rate', 7, 'x', 1, 0, 999, 70, 0, 0, 0, 0, 0),
		('temperature', 8, 'x', 1, 0, 999, 37, 0, 0, 0, 0, 0),
		('hygiene', 9, 'x', 1, 0, 999, 80, 0, 0, 0, 0, 0),
		('alcohol', 10, 'x', 1, 0, 999, 0, 0, 0, 0, 0, 0),
		('toxin', 11, 'x', 1, 0, 999, 0, 0, 0, 0, 0, 0);
	INSERT INTO character_stats
	SELECT characters.id, stats.id, start * 14400000
	FROM characters CROSS JOIN stats WHERE stats.position > 6;

	CREATE TABLE meal_effects (
		character_id INTEGER NOT NULL,
		meal INTEGER NOT NULL,
		position INTEGER NOT NULL,
		stat_id INTEGER NOT NULL REFERENCES stats (id),
		mode TEXT NOT NULL,
		amount REAL NOT NULL,
		PRIMARY KEY (character_id, meal, position),
		FOREIGN KEY (character_id, meal)
			REFERENCES meals (character_id, position)
	) STRICT;

	INSERT INTO meal_effects
	SELECT character_id, meals.position, stats.position, stats.id, 'add',
		CASE code
			WHEN 'satiety' THEN satiety_parts
			WHEN 'hydration' THEN hydration_parts
			ELSE energy_parts
		END / 14400000.0 AS points
	FROM meals CROSS JOIN stats
	WHERE code IN ('satiety', 'hydration', 'energy') AND points > 0;

	ALTER TABLE meals DROP COLUMN satiety_parts;
	ALTER TABLE meals DROP COLUMN hydration_parts;
	ALTER TABLE meals DROP COLUMN energy_parts;

	ALTER TABLE consumables DROP COLUMN satiety;
	ALTER TABLE consumables DROP COLUMN hydration;
	ALTER TABLE consumables DROP COLUMN energy;

	CREATE TABLE item_effects (
		item_id INTEGER NOT NULL
			REFERENCES consumables (item_id) ON DELETE CASCADE,
		stat_id INTEGER NOT NULL REFERENCES stats (id),
		mode TEXT NOT NULL,
		position INTEGER NOT NULL,
		amount REAL NOT NULL,
		PRIMARY KEY (item_id, stat_id, mode)
	) STRICT;

	CREATE TABLE ratings (
		code TEXT NOT NULL PRIMARY KEY,
		position INTEGER NOT NULL,
		name TEXT NOT NULL,
		start INTEGER NOT NULL,
		muscle REAL NOT NULL,
		fat_percent REAL NOT NULL,
		height REAL NOT NULL,
		hungry INTEGER NOT NULL,
		tired INTEGER NOT NULL,
		dizzy INTEGER NOT NULL,
		drunk INTEGER NOT NULL,
		sick INTEGER NOT NULL
	) STRICT;
	`,
	// Item codes are English. Meals keep the code of their item.
	`
	CREATE TEMP TABLE new_codes (
		old TEXT NOT NULL PRIMARY KEY,
		new TEXT NOT NULL
	) STRICT;

	INSERT INTO new_codes (old, new) VALUES
		('bun-cha', 'grilled_pork_noodles'),
		('com-tam', 'broken_rice'),
		('banh-mi', 'banh_mi'),
		('xoi', 'sticky_rice'),
		('mi-goi', 'instant_noodles'),
		('trung-vit-lon', 'balut'),
		('che-dau', 'sweet_bean_soup'),
		('chuoi', 'banana'),
		('nuoc-loc', 'water'),
		('tra-da', 'iced_tea'),
		('sua-dau-nanh', 'soy_milk'),
		('nuoc-mia', 'sugarcane_juice'),
		('sinh-to-bo', 'avocado_smoothie'),
		('ca-phe-sua', 'milk_coffee'),
		('bia-hoi', 'draft_beer'),
		('ga-ran', 'fried_chicken'),
		('uc-ga', 'chicken_breast'),
		('chao-trang', 'rice_porridge'),
		('sua-chua', 'yogurt'),
		('muc-kho', 'dried_squid'),
		('bim-bim', 'chips'),
		('com-thiu', 'spoiled_rice'),
		('hai-san-uon', 'spoiled_seafood'),
		('ca-phe-den', 'black_coffee'),
		('tra-sua', 'milk_tea'),
		('nuoc-ngot', 'soda'),
		('nuoc-tang-luc', 'energy_drink'),
		('nuoc-dien-giai', 'electrolyte_drink'),
		('sua-whey', 'whey_shake'),
		('nuoc-chanh', 'lemonade'),
		('ruou-de', 'rice_wine');

	UPDATE items SET code = new FROM new_codes WHERE code = old;
	UPDATE meals SET item = new FROM new_codes WHERE item = old;

	DROP TABLE new_codes;
	`,
	// Where people are, and what they can do to each other.
	`
	CREATE TABLE interactions (
		code TEXT NOT NULL PRIMARY KEY,
		position INTEGER NOT NULL,
		name TEXT NOT NULL,
		range_m REAL NOT NULL,
		stamina_cost INTEGER NOT NULL,
		effect TEXT NOT NULL,
		amount REAL
	) STRICT;

	ALTER TABLE characters ADD COLUMN x INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE characters ADD COLUMN y INTEGER NOT NULL DEFAULT 0;
	`,
	// Names of columns carry no unit. Items have a shape, some hold others,
	// and each real one is a row of things.
	`
	ALTER TABLE consumables RENAME COLUMN digest_min TO digest_time;
	ALTER TABLE characters RENAME COLUMN dry_units TO dry;
	ALTER TABLE characters RENAME COLUMN racing_units TO racing;
	ALTER TABLE interactions RENAME COLUMN range_m TO range;
	ALTER TABLE ratings RENAME COLUMN fat_percent TO body_fat;

	ALTER TABLE interactions ADD COLUMN destination TEXT;
	ALTER TABLE ratings ADD COLUMN loaded INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE items ADD COLUMN shape TEXT NOT NULL DEFAULT '#';

	CREATE TABLE containers (
		item_id INTEGER NOT NULL PRIMARY KEY
			REFERENCES items (id) ON DELETE CASCADE,
		width INTEGER NOT NULL,
		height INTEGER NOT NULL,
		max_load REAL NOT NULL
	) STRICT;

	CREATE TABLE things (
		id INTEGER NOT NULL PRIMARY KEY,
		item_id INTEGER NOT NULL REFERENCES items (id),
		place TEXT NOT NULL,
		holder_id INTEGER REFERENCES characters (id),
		container_id INTEGER REFERENCES things (id)
			DEFERRABLE INITIALLY DEFERRED,
		x INTEGER,
		y INTEGER,
		turn INTEGER
	) STRICT;
	`,
];
