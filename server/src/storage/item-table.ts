import type { DatabaseSync } from "node:sqlite";
import { type Ability, type Item, parseItems, unreachable } from "@city/core";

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
	`);
	db.exec("DELETE FROM consumables");
	for (const [position, item] of items.entries()) {
		const { code, kind, name, abilities } = item;
		upsert.run({ code, kind, name, position });
		for (const ability of abilities) {
			insertAbility(db, code, ability);
		}
	}
	db.prepare(
		"DELETE FROM items WHERE code NOT IN (SELECT value FROM json_each(?))",
	).run(JSON.stringify(items.map(({ code }) => code)));
}

function insertAbility(db: DatabaseSync, code: string, ability: Ability): void {
	switch (ability.kind) {
		case "consumable": {
			const { food, water, minutes } = ability;
			db.prepare(
				"INSERT INTO consumables (code, food_points, water_points, minutes) VALUES (?, ?, ?, ?)",
			).run(code, food, water, minutes);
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
			"SELECT code, food_points AS food, water_points AS water, minutes FROM consumables",
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}

function textRows(
	db: DatabaseSync,
	query: string,
): readonly Readonly<Record<string, string>>[] {
	return db
		.prepare(query)
		.all()
		.map((row) =>
			Object.fromEntries(
				Object.entries(row).map(([column, value]) => [
					column,
					String(value),
				]),
			),
		);
}
