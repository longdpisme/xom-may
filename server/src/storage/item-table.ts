import type { DatabaseSync } from "node:sqlite";
import { type Ability, type Item, parseItems, unreachable } from "@city/core";
import { textRows } from "./text-rows.ts";

// Updates in place and never clears the table: rows that point to an
// item must survive a restart.
export function syncItems(db: DatabaseSync, items: readonly Item[]): void {
	const upsert = db.prepare(`
		INSERT INTO items (code, kind, name, position)
		VALUES (:code, :kind, :name, :position)
		ON CONFLICT (code) DO UPDATE SET
			kind = excluded.kind,
			name = excluded.name,
			position = excluded.position
		RETURNING id
	`);
	db.exec("DELETE FROM consumables");
	for (const [position, item] of items.entries()) {
		const { code, kind, name, abilities } = item;
		const row = upsert.get({ code, kind, name, position });
		for (const ability of abilities) {
			insertAbility(db, Number(row?.id), ability);
		}
	}
	db.prepare(
		"DELETE FROM items WHERE code NOT IN (SELECT value FROM json_each(?))",
	).run(JSON.stringify(items.map(({ code }) => code)));
}

function insertAbility(
	db: DatabaseSync,
	itemId: number,
	ability: Ability,
): void {
	switch (ability.kind) {
		case "consumable": {
			const { food, water, minutes } = ability;
			db.prepare(
				"INSERT INTO consumables (item_id, food_points, water_points, minutes) VALUES (?, ?, ?, ?)",
			).run(itemId, food, water, minutes);
			return;
		}
		default:
			unreachable(ability.kind);
	}
}

export function readItems(db: DatabaseSync): readonly Item[] {
	const result = parseItems({
		items: textRows(
			db,
			"SELECT code, name, kind FROM items ORDER BY position",
		),
		consumables: textRows(
			db,
			"SELECT code, food_points AS food, water_points AS water, minutes FROM consumables JOIN items ON items.id = item_id",
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}
