import { existsSync, realpathSync, statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { InteractionRule, Item, Rating, Stats, World } from "@city/core";
import type { Outcome, WorldStore } from "../game/index.ts";
import { attempt } from "./attempt.ts";
import { readInteractions, syncInteractions } from "./interaction-table.ts";
import { readItems, syncItems } from "./item-table.ts";
import { MIGRATIONS } from "./migrations.ts";
import { readRatings, syncRatings } from "./rating-table.ts";
import { readStats, syncStats } from "./stat-table.ts";
import { checkUsedItems } from "./thing-table.ts";
import { readWorld, writeWorld } from "./world-table.ts";

// What the CSV files say.
export type MasterData = {
	readonly items: readonly Item[];
	readonly stats: Stats;
	readonly ratings: readonly Rating[];
	readonly interactions: readonly InteractionRule[];
};

export type SaveFile = MasterData & {
	readonly world: World;
	readonly store: WorldStore;
	readonly close: () => void;
};

// "city" in ASCII. Tells our files from those of other programs.
const APPLICATION_ID = 0x63697479;
const SQLITE_BUSY = 5;
// Longer would make the game stutter.
const BUSY_MS = 200;

export function openSave(
	path: string,
	data: MasterData,
	migrations: readonly string[] = MIGRATIONS,
): Outcome<SaveFile> {
	const lock = lockSave(path);
	if (lock.kind === "error") {
		return lock;
	}
	const opened = openLocked(path, data, migrations);
	if (opened.kind === "error") {
		lock.value.close();
		return opened;
	}
	const { db, ...content } = opened.value;
	return {
		kind: "ok",
		value: {
			...content,
			store: { save: (world) => save(db, path, world) },
			close: () => {
				db.close();
				lock.value.close();
			},
		},
	};
}

// The system frees this lock when the process dies, even by kill -9.
// A file of its own, so other tools can still read the save.
function lockSave(path: string): Outcome<DatabaseSync> {
	const locked = attempt(() => {
		// Two names of one file must meet at one lock.
		const real = existsSync(path) ? realpathSync(path) : path;
		return new DatabaseSync(`${real}-lock`, { timeout: 0 });
	});
	if (locked.kind === "error") {
		return cannotOpen(path, locked.message);
	}
	try {
		locked.value.exec("BEGIN EXCLUSIVE");
		return locked;
	} catch (error) {
		locked.value.close();
		return isBusy(error)
			? fail(
					`Save file ${path} is already in use by another world.`,
				)
			: cannotOpen(path, String(error));
	}
}

type Opened = MasterData & {
	readonly world: World;
	readonly db: DatabaseSync;
};

function openLocked(
	path: string,
	data: MasterData,
	migrations: readonly string[],
): Outcome<Opened> {
	const version = attempt(() => readVersion(path));
	if (version.kind === "error") {
		return cannotOpen(path, version.message);
	}
	if (version.value > migrations.length) {
		return cannotOpen(path, "made by a newer version of the game");
	}
	const db = attempt(() => new DatabaseSync(path, { timeout: BUSY_MS }));
	if (db.kind === "error") {
		return cannotOpen(path, db.message);
	}
	const opened = attempt(() => {
		const loaded = transaction(db.value, () => {
			migrate(db.value, version.value, migrations);
			syncStats(db.value, data.stats);
			syncRatings(db.value, data.ratings);
			syncInteractions(db.value, data.interactions);
			const used = checkUsedItems(db.value, data.items);
			if (used.kind === "error") {
				return cannotOpen(path, used.message);
			}
			syncItems(db.value, data.items);
			return load(db.value, path);
		});
		// Only now: turning WAL on writes to the file, and a refused
		// file must not change.
		if (loaded.kind === "ok") {
			db.value.exec("PRAGMA synchronous = FULL");
			db.value.exec("PRAGMA journal_mode = WAL");
		}
		return loaded;
	});
	const loaded =
		opened.kind === "ok"
			? opened.value
			: cannotOpen(path, opened.message);
	if (loaded.kind === "error") {
		db.value.close();
		return loaded;
	}
	return { kind: "ok", value: { ...loaded.value, db: db.value } };
}

// Read only: a file that is not ours must stay as it is.
function readVersion(path: string): number {
	if (!existsSync(path) || statSync(path).size === 0) {
		return 0;
	}
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		if (readPragma(db, "application_id") !== APPLICATION_ID) {
			throw new Error("not a save file of this game");
		}
		return readPragma(db, "user_version");
	} finally {
		db.close();
	}
}

function readPragma(db: DatabaseSync, name: string): number {
	return Number(db.prepare(`PRAGMA ${name}`).get()?.[name]);
}

function migrate(
	db: DatabaseSync,
	version: number,
	migrations: readonly string[],
): void {
	for (const migration of migrations.slice(version)) {
		db.exec(migration);
	}
	db.exec(`PRAGMA application_id = ${APPLICATION_ID}`);
	db.exec(`PRAGMA user_version = ${migrations.length}`);
}

function load(db: DatabaseSync, path: string): Outcome<Omit<Opened, "db">> {
	const items = readItems(db);
	const stats = readStats(db);
	const ratings = readRatings(db);
	const interactions = readInteractions(db);
	const result = readWorld(db, stats);
	return result.kind === "ok"
		? {
				kind: "ok",
				value: {
					items,
					stats,
					ratings,
					interactions,
					world: result.world,
				},
			}
		: fail(`Save file ${path} is corrupted at: ${result.where}`);
}

function save(db: DatabaseSync, path: string, world: World): Outcome<null> {
	const saved = attempt(() =>
		transaction(db, () => {
			writeWorld(db, world);
			return { kind: "ok", value: null };
		}),
	);
	return saved.kind === "ok"
		? saved.value
		: fail(`cannot save ${path}: ${saved.message}`);
}

// All or nothing: an error outcome undoes everything, like a throw.
function transaction<T>(db: DatabaseSync, work: () => Outcome<T>): Outcome<T> {
	db.exec("BEGIN IMMEDIATE");
	try {
		const result = work();
		db.exec(result.kind === "ok" ? "COMMIT" : "ROLLBACK");
		return result;
	} catch (error) {
		// SQLite already rolled back by itself on some errors.
		if (db.isTransaction) {
			db.exec("ROLLBACK");
		}
		throw error;
	}
}

function isBusy(error: unknown): boolean {
	return (
		error instanceof Error &&
		"errcode" in error &&
		error.errcode === SQLITE_BUSY
	);
}

function cannotOpen(
	path: string,
	reason: string,
): { kind: "error"; message: string } {
	return fail(`Cannot open save file ${path}: ${reason}`);
}

function fail(message: string): { kind: "error"; message: string } {
	return { kind: "error", message };
}
