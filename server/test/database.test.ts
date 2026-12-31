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
import { loadStats } from "../src/storage/data-files.ts";
import { openSave, type SaveFile } from "../src/storage/database.ts";
import { MIGRATIONS } from "../src/storage/migrations.ts";

const DATA = fileURLToPath(new URL("../../data", import.meta.url));

const makePath = () => join(mkdtempSync(join(tmpdir(), "city-db-")), "city.db");

function food(code: string, points: number): Item {
	const ability = {
		kind: "consumable",
		food: points,
		water: 0,
		minutes: 10,
	} as const;
	return { code, name: code, kind: "food", abilities: [ability] };
}

const PHO = [food("pho", 40)];

const settings = parseSettings({});
if (settings.kind === "error") {
	throw new Error(settings.error.where);
}
const stats = loadStats({
	stats: join(DATA, "stats.csv"),
	thresholds: join(DATA, "thresholds.csv"),
});
if (stats.kind === "error") {
	throw new Error(stats.message);
}
const STATS = stats.value;
const RULES = { items: PHO, stats: STATS, settings: settings.value };

function open(
	path: string,
	items: readonly Item[] = PHO,
	migrations = MIGRATIONS,
): SaveFile {
	const result = openSave(path, { items, stats: STATS }, migrations);
	if (result.kind === "error") {
		throw new Error(result.message);
	}
	return result.value;
}

function worldOf(...names: readonly string[]): World {
	return names.reduce((world, name) => {
		const made = apply(world, RULES, { kind: "create", name });
		if (made.kind === "error") {
			throw new Error(made.error.kind);
		}
		const id = made.world.characters.at(-1)?.id ?? 0;
		const ate = apply(made.world, RULES, {
			kind: "character",
			id,
			command: { kind: "use", item: "pho" },
		});
		return ate.kind === "ok" ? ate.world : made.world;
	}, createWorld());
}

test("loading items that fail halfway keeps the whole old list", () => {
	const path = makePath();
	open(path).close();
	const before = readFileSync(path);
	const half = [food("pho", 50), food("xoi", 1.5)];
	expect(openSave(path, { items: half, stats: STATS }).kind).toBe(
		"error",
	);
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
	expect(openSave(path, { items: PHO, stats: STATS })).toEqual({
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
		openSave(path, { items: PHO, stats: STATS }, [
			...MIGRATIONS,
			bad,
		]).kind,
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
		characters: [
			{
				id: 1,
				name: "Na",
				activity: "sleep",
				life: { kind: "alive" },
				body: {
					food: 14_401_000,
					water: 0,
					energy: 720_000_000,
					stamina: 1_440_000_000,
					fat: 432_000_000,
					muscle: 432_000_000,
					blood: 1_440_000_000,
					meals: [
						{
							item: "pho",
							food: 576_000_000,
							water: 0,
							duration: 24000,
							elapsed: 7,
						},
					],
					injuries: [],
					dry: 0,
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

test("a file of version 2 opens: every stat, thirst and first aid kept", () => {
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
			life: { cause: "thirst", reviving: true },
			body: {
				food: 1,
				water: 0,
				energy: 3,
				stamina: 4,
				fat: 5,
				muscle: 6,
				blood: 7,
				dry: 77,
			},
		},
	]);
	file.close();
});

test("injuries, fainting, death and the sleep window come back as saved", () => {
	const path = makePath();
	const file = open(path);
	const made = worldOf("Na", "Mận", "Bà Tư");
	const [na, man, tu] = made.characters;
	if (na === undefined || man === undefined || tu === undefined) {
		throw new Error("missing");
	}
	const world: World = {
		time: 5000,
		characters: [
			{
				...na,
				activity: "sleep",
				body: {
					...na.body,
					dry: 40,
					rhythm: {
						start: 5,
						asleepAt: 400,
						shiftedAt: 300,
					},
				},
			},
			{
				...man,
				life: {
					kind: "unconscious",
					since: 4000,
					cause: "blood-loss",
					reviving: true,
				},
				body: {
					...man.body,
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
