import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
	apply,
	createWorld,
	type Item,
	parseSettings,
	type World,
} from "@city/core";
import { expect, test } from "vitest";
import {
	loadInteractions,
	loadRatings,
	loadStats,
} from "../src/storage/data-files.ts";
import { openSave, type SaveFile } from "../src/storage/database.ts";
import { MIGRATIONS } from "../src/storage/migrations.ts";

const DATA = fileURLToPath(new URL("../../data", import.meta.url));

const makePath = () => join(mkdtempSync(join(tmpdir(), "city-db-")), "city.db");

function food(code: string, points: number): Item {
	const ability = {
		kind: "consumable",
		action: "eat",
		effects: [{ stat: "satiety", mode: "add", amount: points }],
		digestTime: 10,
	} as const;
	return {
		code,
		name: code,
		kind: "food",
		weight: 0.8,
		volume: 1,
		durabilityMax: null,
		shape: "##/#.",
		abilities: [ability],
	};
}

const PHO = [food("pho", 40)];

const settings = parseSettings({});
if (settings.kind === "error") {
	throw new Error(settings.error.where);
}
const stats = loadStats({
	stats: join(DATA, "stats/stats.csv"),
	thresholds: join(DATA, "stats/thresholds.csv"),
});
if (stats.kind === "error") {
	throw new Error(stats.message);
}
const STATS = stats.value;
const ratings = loadRatings({ ratings: join(DATA, "stats/ratings.csv") });
if (ratings.kind === "error") {
	throw new Error(ratings.message);
}
const RATINGS = ratings.value;
const interactions = loadInteractions({
	interactions: join(DATA, "interactions/interactions.csv"),
});
if (interactions.kind === "error") {
	throw new Error(interactions.message);
}
const INTERACTIONS = interactions.value;
const RULES = {
	items: PHO,
	stats: STATS,
	ratings: RATINGS,
	interactions: INTERACTIONS,
	settings: settings.value,
};

function open(
	path: string,
	items: readonly Item[] = PHO,
	migrations = MIGRATIONS,
): SaveFile {
	const result = openSave(
		path,
		{
			items,
			stats: STATS,
			ratings: RATINGS,
			interactions: INTERACTIONS,
		},
		migrations,
	);
	if (result.kind === "error") {
		throw new Error(result.message);
	}
	return result.value;
}

function worldOf(...names: readonly string[]): World {
	return names.reduce((world, name) => {
		const made = apply(world, RULES, {
			kind: "create",
			name,
			height: 165,
		});
		if (made.kind === "error") {
			throw new Error(made.error.kind);
		}
		const id = made.world.characters.at(-1)?.id ?? 0;
		const got = apply(made.world, RULES, {
			kind: "create-item",
			id,
			item: "pho",
		});
		if (got.kind === "error") {
			throw new Error(got.error.kind);
		}
		const ate = apply(got.world, RULES, {
			kind: "interact",
			id,
			interaction: {
				code: "use",
				target: null,
				item: { code: "pho", id: null },
				part: null,
				into: null,
				at: null,
				turn: null,
			},
		});
		return ate.kind === "ok" ? ate.world : made.world;
	}, createWorld());
}

test("loading items that fail halfway keeps the whole old list", () => {
	const path = makePath();
	open(path).close();
	const before = readFileSync(path);
	// The second item gives satiety twice, which its table refuses.
	const twice = food("sticky_rice", 5);
	const half = [
		food("pho", 50),
		{
			...twice,
			abilities: [...twice.abilities, ...twice.abilities],
		},
	];
	expect(
		openSave(path, {
			items: half,
			stats: STATS,
			ratings: RATINGS,
			interactions: INTERACTIONS,
		}).kind,
	).toBe("error");
	expect(readFileSync(path)).toEqual(before);
	const again = open(path);
	expect(again.items).toEqual(PHO);
	again.close();
});

test("a character who left with food still digesting is gone after a save", () => {
	const path = makePath();
	const file = open(path);
	const both = worldOf("Na", "Mận");
	expect(file.store.save(both).kind).toBe("ok");
	const one = { ...both, characters: both.characters.slice(1) };
	expect(file.store.save(one).kind).toBe("ok");
	file.close();
	const again = open(path);
	expect(again.world).toEqual(one);
	again.close();
});

test("an older file is upgraded and keeps its world; the newer one is then refused", () => {
	const path = makePath();
	const file = open(path);
	const world = worldOf("Na");
	file.store.save(world);
	file.close();

	const sample = "ALTER TABLE world ADD COLUMN mood INTEGER DEFAULT 1";
	const upgraded = open(path, PHO, [...MIGRATIONS, sample]);
	expect(upgraded.world).toEqual(world);
	upgraded.close();

	const before = readFileSync(path);
	expect(
		openSave(path, {
			items: PHO,
			stats: STATS,
			ratings: RATINGS,
			interactions: INTERACTIONS,
		}),
	).toEqual({
		kind: "error",
		message: expect.stringMatching(
			`${path}.*newer version of the game`,
		),
	});
	expect(readFileSync(path)).toEqual(before);
});

test("a failed upgrade leaves the old version whole", () => {
	const path = makePath();
	open(path).close();
	const before = readFileSync(path);
	const bad = "CREATE TABLE extra (id INTEGER) STRICT; SELECT nothing;";
	expect(
		openSave(
			path,
			{
				items: PHO,
				stats: STATS,
				ratings: RATINGS,
				interactions: INTERACTIONS,
			},
			[...MIGRATIONS, bad],
		).kind,
	).toBe("error");
	expect(readFileSync(path)).toEqual(before);
	open(path).close();
});

test("a file of version 1 opens: old stats and meals kept, the rest like new", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	db.exec(MIGRATIONS[0] ?? "");
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 1;
		UPDATE world SET time = 1000;
		INSERT INTO characters VALUES
			('na', 0, 'Na', 'sleep', 14401, 0, 720000, 1440000);
		INSERT INTO digesting VALUES
			('na', 0, 'pho', 576000, 0, 24000, 7);
	`);
	db.close();
	const file = open(path);
	expect(file.world).toEqual({
		time: 1000,
		things: [],
		characters: [
			{
				id: 1,
				name: "Na",
				height: 165,
				position: { x: 0, y: 0 },
				activity: "sleep",
				life: { kind: "alive" },
				body: {
					satiety: 14_401_000,
					hydration: 0,
					energy: 720_000_000,
					stamina: 1_440_000_000,
					fat: 12 * 14_400_000,
					muscle: 28 * 14_400_000,
					blood: 1_440_000_000,
					heart_rate: 70 * 14_400_000,
					temperature: 37 * 14_400_000,
					hygiene: 80 * 14_400_000,
					alcohol: 0,
					toxin: 0,
					meals: [
						{
							item: "pho",
							effects: [
								{
									stat: "satiety",
									mode: "add",
									amount: 40,
								},
							],
							duration: 24000,
							elapsed: 7,
						},
					],
					injuries: [],
					reviving: false,
					dry: 0,
					racing: 0,
					rhythm: {
						start: 1320,
						asleepAt: null,
						shiftedAt: null,
					},
				},
			},
		],
	});
	expect(file.store.save(file.world).kind).toBe("ok");
	file.close();
});

test("a file of version 2 opens: every stat, thirst and first aid kept, fat and muscle in kg", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	db.exec(MIGRATIONS[0] ?? "");
	db.exec(MIGRATIONS[1] ?? "");
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 2;
		INSERT INTO items VALUES ('old', 'food', 'Old', 0);
		INSERT INTO consumables VALUES ('old', 1, 1, 1);
		INSERT INTO characters VALUES
			(4, 0, 'Na', 'stand', 'unconscious', 0, 'thirst', 1,
			1320, NULL, NULL);
		INSERT INTO character_vitals VALUES (4, 1, 0, 3, 4, 5, 6, 7, 77);
	`);
	db.close();
	const file = open(path);
	expect(file.items).toEqual(PHO);
	expect(file.world.characters).toMatchObject([
		{
			id: 4,
			life: { kind: "alive" },
			body: {
				reviving: true,
				satiety: 1,
				hydration: 0,
				energy: 3,
				stamina: 4,
				fat: 2,
				muscle: 13 * 14_400_000 + 3,
				blood: 7,
				dry: 77,
			},
		},
	]);
	file.close();
});

test("injuries, first aid, death and the sleep window come back as saved", () => {
	const path = makePath();
	const file = open(path);
	const made = worldOf("Na", "Mận", "Bà Tư");
	const [na, man, tu] = made.characters;
	if (na === undefined || man === undefined || tu === undefined) {
		throw new Error("missing");
	}
	const world: World = {
		...made,
		time: 5000,
		characters: [
			{
				...na,
				activity: "sleep",
				body: {
					...na.body,
					dry: 40,
					racing: 30,
					rhythm: {
						start: 5,
						asleepAt: 400,
						shiftedAt: 300,
					},
				},
			},
			{
				...man,
				body: {
					...man.body,
					reviving: true,
					injuries: [
						{
							id: 2,
							part: "left-arm",
							bleed: 3,
							care: { kind: "open" },
						},
						{
							id: 5,
							part: "head",
							bleed: 20,
							care: {
								kind: "bandaged",
								left: 77,
							},
						},
					],
				},
			},
			{
				...tu,
				height: 180,
				life: {
					kind: "dead",
					since: 4900,
					cause: "hunger",
				},
			},
		],
	};
	expect(file.store.save(world).kind).toBe("ok");
	file.close();
	const again = open(path);
	expect(again.world).toEqual(world);
	again.close();
});

test("an item comes back with its size, wear and effects", () => {
	const path = makePath();
	const items: readonly Item[] = [
		{
			code: "coffee",
			name: "Cà phê",
			kind: "drink",
			weight: 0.25,
			volume: 0.3,
			durabilityMax: 5,
			shape: "#/#",
			abilities: [
				{
					kind: "consumable",
					action: "drink",
					effects: [
						{
							stat: "energy",
							mode: "add",
							amount: -10,
						},
						{
							stat: "fat",
							mode: "add",
							amount: 0.25,
						},
						{
							stat: "heart_rate",
							mode: "shift",
							amount: 10,
						},
					],
					digestTime: 10,
				},
			],
		},
	];
	const file = open(path, items);
	expect(file.items).toEqual(items);
	file.close();
});

const BAG: Item = {
	...food("backpack", 1),
	kind: "bag",
	abilities: [{ kind: "container", width: 3, height: 3, maxLoad: 9 }],
};

function packedWorld(): World {
	const world = worldOf("Na");
	return {
		...world,
		things: [
			{
				id: 2,
				item: "pho",
				place: {
					kind: "inside",
					container: 5,
					at: { x: 1, y: 0 },
					turn: 270,
				},
			},
			{
				id: 5,
				item: "backpack",
				place: { kind: "held", by: 1 },
			},
			{
				id: 9,
				item: "pho",
				place: {
					kind: "ground",
					at: { x: -1500, y: 20 },
				},
			},
		],
	};
}

test("things come back where they were, and may go again", () => {
	const path = makePath();
	const file = open(path, [...PHO, BAG]);
	const world = packedWorld();
	expect(file.store.save(world).kind).toBe("ok");
	expect(file.store.save(world).kind).toBe("ok");
	file.close();
	const again = open(path, [...PHO, BAG]);
	expect(again.world).toEqual(world);
	expect(again.store.save({ ...world, things: [] }).kind).toBe("ok");
	again.close();
});

test("the files may not take away an item the world still uses", () => {
	const path = makePath();
	const file = open(path, [...PHO, BAG]);
	file.store.save(packedWorld());
	file.close();
	const before = readFileSync(path);
	const errorWith = (items: readonly Item[]) => {
		const result = openSave(path, { ...RULES, items });
		return result.kind === "error" ? result.message : "opened";
	};
	expect(errorWith([BAG])).toMatch(/item pho is still .* items\.csv$/);
	expect(errorWith([...PHO, { ...BAG, abilities: [] }])).toMatch(
		/item backpack still holds things.* containers\.csv$/,
	);
	expect(readFileSync(path)).toEqual(before);
});

test("a file of version 4 opens: renamed stats keep their ids and values", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	for (const migration of MIGRATIONS.slice(0, 4)) {
		db.exec(migration);
	}
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 4;
		INSERT INTO characters
			(id, position, name, activity, life, reviving,
			sleep_start, dry_units)
		VALUES (1, 0, 'Na', 'stand', 'alive', 0, 1320, 0);
	`);
	const idsOf = (from: DatabaseSync) =>
		from.prepare("SELECT code, id FROM stats").all();
	db.exec(`
		UPDATE stats SET id = id + 10;
		INSERT INTO character_stats
		SELECT 1, id, ${30 * 14_400_000} FROM stats;
	`);
	const old = Object.fromEntries(
		idsOf(db).map((row) => [row.code, row.id]),
	);
	db.close();
	const file = open(path);
	expect(file.world.characters).toMatchObject([
		{
			height: 165,
			body: {
				satiety: 30 * 14_400_000,
				hydration: 30 * 14_400_000,
				fat: 12 * 14_400_000,
				muscle: 28 * 14_400_000,
			},
		},
	]);
	file.close();
	const after = new DatabaseSync(path);
	const { food, water, ...same } = old;
	expect(
		Object.fromEntries(
			idsOf(after).map((row) => [row.code, row.id]),
		),
	).toMatchObject({ ...same, satiety: food, hydration: water });
	after.close();
});

test("a file of version 5 opens: meals keep every number, ids stay", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	for (const migration of MIGRATIONS.slice(0, 5)) {
		db.exec(migration);
	}
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 5;
		INSERT INTO items VALUES
			(7, 'pho', 'food', 'Old', 0, 0.8, 1, NULL);
		INSERT INTO consumables VALUES (7, 'eat', 40, 10, 0, 20);
		INSERT INTO characters
			(id, position, name, activity, life, reviving,
			sleep_start, dry_units, height)
		VALUES (3, 0, 'Na', 'run', 'alive', 0, 1320, 0, 180);
		INSERT INTO character_stats
		SELECT 3, id, ${30 * 14_400_000} FROM stats;
		INSERT INTO meals
			(character_id, position, item, duration,
			elapsed, satiety_parts, hydration_parts,
			energy_parts)
		VALUES (3, 0, 'old', 24000, 7, 576000000, 0, 144000000);
	`);
	db.close();
	const file = open(path);
	expect(file.world.characters).toMatchObject([
		{
			id: 3,
			height: 180,
			activity: "run",
			body: {
				satiety: 30 * 14_400_000,
				heart_rate: 70 * 14_400_000,
				temperature: 37 * 14_400_000,
				meals: [
					{
						item: "old",
						duration: 24000,
						elapsed: 7,
						effects: [
							{
								stat: "satiety",
								mode: "add",
								amount: 40,
							},
							{
								stat: "energy",
								mode: "add",
								amount: 10,
							},
						],
					},
				],
			},
		},
	]);
	file.close();
	const after = new DatabaseSync(path);
	expect(after.prepare("SELECT id FROM items").all()).toEqual([
		{ id: 7 },
	]);
	after.close();
});

test("a file of version 6 opens: item codes and meals become English", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	for (const migration of MIGRATIONS.slice(0, 6)) {
		db.exec(migration);
	}
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 6;
		INSERT INTO items VALUES
			(7, 'pho', 'food', 'Pho', 0, 0.8, 1, NULL),
			(8, 'bia-hoi', 'drink', 'Beer', 1, 0.3, 0.4, NULL);
		INSERT INTO characters
			(id, position, name, activity, life, reviving,
			sleep_start, dry_units, height)
		VALUES (3, 0, 'Na', 'stand', 'alive', 0, 1320, 0, 165);
		INSERT INTO character_stats
		SELECT 3, id, ${30 * 14_400_000} FROM stats;
		INSERT INTO meals
			(character_id, position, item, duration, elapsed)
		VALUES (3, 0, 'bia-hoi', 24000, 7), (3, 1, 'pho', 24000, 7);
	`);
	db.close();
	open(path, [...PHO, food("draft_beer", 5)]).close();
	const after = new DatabaseSync(path);
	expect(
		after.prepare("SELECT id, code FROM items ORDER BY id").all(),
	).toEqual([
		{ id: 7, code: "pho" },
		{ id: 8, code: "draft_beer" },
	]);
	expect(after.prepare("SELECT item FROM meals").all()).toEqual([
		{ item: "draft_beer" },
		{ item: "pho" },
	]);
	after.close();
});

test("a file of version 8 opens: same numbers under names without a unit", () => {
	const path = makePath();
	const db = new DatabaseSync(path);
	for (const migration of MIGRATIONS.slice(0, 8)) {
		db.exec(migration);
	}
	db.exec(`
		PRAGMA application_id = ${0x63697479};
		PRAGMA user_version = 8;
		INSERT INTO characters
			(id, position, name, activity, life, reviving,
			sleep_start, dry_units, racing_units, height, x, y)
		VALUES (3, 0, 'Na', 'stand', 'alive', 0, 1320, 40, 30, 165, 5, 6);
		INSERT INTO character_stats
		SELECT 3, id, ${30 * 14_400_000} FROM stats;
	`);
	db.close();
	const file = open(path);
	expect(file.world).toMatchObject({
		characters: [
			{
				position: { x: 5, y: 6 },
				body: { dry: 40, racing: 30 },
			},
		],
		things: [],
	});
	file.close();
});
