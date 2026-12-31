import type { DatabaseSync } from "node:sqlite";
import { containerOf, type Item, type Things } from "@city/core";
import type { Outcome } from "../game/index.ts";

// Before the characters are written: some rows point to them.
export function clearThings(db: DatabaseSync): void {
	db.exec("DELETE FROM things");
}

export function writeThings(db: DatabaseSync, things: Things): void {
	const insert = db.prepare(`
		INSERT INTO things (
			id, item_id, place, holder_id, container_id,
			x, y, turn
		)
		SELECT :id, items.id, :kind, :by, :container, :x, :y, :turn
		FROM items WHERE code = :item
	`);
	for (const { id, item, place } of things) {
		const { x, y } =
			"at" in place ? place.at : { x: null, y: null };
		insert.run({
			id,
			item,
			kind: place.kind,
			by: place.kind === "held" ? place.by : null,
			container:
				place.kind === "inside"
					? place.container
					: null,
			x,
			y,
			turn: place.kind === "inside" ? place.turn : null,
		});
	}
}

// For the decoder of the world.
export function readThings(db: DatabaseSync) {
	return db
		.prepare(`
			SELECT things.id, code, place, holder_id, container_id,
				x, y, turn
			FROM things JOIN items ON items.id = item_id
			ORDER BY things.id
		`)
		.all()
		.map((row) => ({
			id: row.id,
			item: row.code,
			place: {
				kind: row.place,
				by: row.holder_id,
				container: row.container_id,
				at: { x: row.x, y: row.y },
				turn: row.turn,
			},
		}));
}

// Run before syncItems. The files may not take away what the world uses.
export function checkUsedItems(
	db: DatabaseSync,
	items: readonly Item[],
): Outcome<null> {
	const codes = db.prepare(`
		SELECT DISTINCT code FROM items JOIN things ON item_id = items.id
		WHERE :all OR things.id IN (SELECT container_id FROM things)
		ORDER BY code
	`);
	const used = (all: number) =>
		codes.all({ all }).map(({ code }) => String(code));
	const byCode = new Map(items.map((item) => [item.code, item]));
	const missing = used(1).find((code) => !byCode.has(code));
	if (missing !== undefined) {
		return fail(
			`item ${missing} is still in the world`,
			"items.csv",
		);
	}
	const closed = used(0).find((code) => {
		const item = byCode.get(code);
		return item !== undefined && containerOf(item) === undefined;
	});
	return closed === undefined
		? { kind: "ok", value: null }
		: fail(`item ${closed} still holds things`, "containers.csv");
}

function fail(
	reason: string,
	file: string,
): { kind: "error"; message: string } {
	return { kind: "error", message: `${reason}, put it back in ${file}` };
}
