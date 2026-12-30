import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { apply, createWorld, type Item, type World } from "@city/core";
import { expect, test } from "vitest";
import { openSave, type SaveFile } from "../src/storage/database.ts";
import { MIGRATIONS } from "../src/storage/migrations.ts";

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

function open(
	path: string,
	items: readonly Item[] = PHO,
	migrations = MIGRATIONS,
): SaveFile {
	const result = openSave(path, items, migrations);
	if (result.kind === "error") {
		throw new Error(result.message);
	}
	return result.value;
}

function worldOf(...names: readonly string[]): World {
	return names.reduce((world, name) => {
		const made = apply(world, PHO, { kind: "create", name });
		if (made.kind === "error") {
			throw new Error(made.error.kind);
		}
		const id = made.world.characters.at(-1)?.id ?? "";
		const ate = apply(made.world, PHO, {
			kind: "character",
			id,
			command: { kind: "consume", item: "pho" },
		});
		return ate.kind === "ok" ? ate.world : made.world;
	}, createWorld());
}

test("loading items that fail halfway keeps the whole old list", () => {
	const path = makePath();
	open(path).close();
	const before = readFileSync(path);
	const half = [food("pho", 50), food("xoi", 1.5)];
	expect(openSave(path, half).kind).toBe("error");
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
	expect(openSave(path, PHO)).toEqual({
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
	expect(openSave(path, PHO, [...MIGRATIONS, bad]).kind).toBe("error");
	expect(readFileSync(path)).toEqual(before);
	open(path).close();
});
