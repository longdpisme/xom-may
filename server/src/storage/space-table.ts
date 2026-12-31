import type { DatabaseSync } from "node:sqlite";
import { MM_PER_METER, parseSpace, type Space } from "@city/core";
import { textRows } from "./text-rows.ts";

// Meters in the tables, like in the CSV files. Characters keep the code
// of their place, not a row here, so all is written again.
export function syncSpace(db: DatabaseSync, space: Space): void {
	db.exec(`
		DELETE FROM doors;
		DELETE FROM places;
		DELETE FROM gaits;
		DELETE FROM actions;
	`);
	insertPlaces(db, space);
	insertDoors(db, space);
	insertGaits(db, space);
	insertActions(db, space);
}

function insertPlaces(db: DatabaseSync, { places }: Space): void {
	const insert = db.prepare(`
		INSERT INTO places (code, position, name, role, width, height)
		VALUES (:code, :position, :name, :role, :width, :height)
	`);
	for (const [position, entry] of places.entries()) {
		insert.run({
			...entry,
			position,
			width: entry.width / MM_PER_METER,
			height: entry.height / MM_PER_METER,
		});
	}
}

function insertDoors(db: DatabaseSync, { doors }: Space): void {
	const insert = db.prepare(`
		INSERT INTO doors (place, "to", position, x, y)
		VALUES (:place, :to, :position, :x, :y)
	`);
	for (const [position, entry] of doors.entries()) {
		insert.run({
			...entry,
			position,
			x: entry.x / MM_PER_METER,
			y: entry.y / MM_PER_METER,
		});
	}
}

function insertGaits(db: DatabaseSync, { gaits }: Space): void {
	const insert = db.prepare(`
		INSERT INTO gaits (code, position, name, slowest, fastest)
		VALUES (:code, :position, :name, :slowest, :fastest)
	`);
	for (const [position, entry] of Object.values(gaits).entries()) {
		insert.run({ ...entry, position });
	}
}

function insertActions(db: DatabaseSync, { actions }: Space): void {
	const insert = db.prepare(`
		INSERT INTO actions (code, position, name, range, stamina)
		VALUES (:code, :position, :name, :range, :stamina)
	`);
	for (const [position, entry] of Object.values(actions).entries()) {
		insert.run({
			...entry,
			position,
			range: entry.range / MM_PER_METER,
		});
	}
}

export function readSpace(db: DatabaseSync): Space {
	const result = parseSpace({
		places: textRows(
			db,
			`
			SELECT code, name, coalesce(role, '') AS role, width, height
			FROM places ORDER BY position
			`,
		),
		doors: textRows(
			db,
			'SELECT place, "to", x, y FROM doors ORDER BY position',
		),
		gaits: textRows(
			db,
			"SELECT code, name, slowest, fastest FROM gaits ORDER BY position",
		),
		actions: textRows(
			db,
			"SELECT code, name, range, stamina FROM actions ORDER BY position",
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}
