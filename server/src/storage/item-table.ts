import type { DatabaseSync } from "node:sqlite";
import {
	type Ability,
	type Effect,
	type Item,
	parseItems,
	unreachable,
} from "@city/core";
import { textRows } from "./text-rows.ts";

// Run after syncStats: effects point to stats. Updates in place: rows
// that point to an item must survive a restart.
export function syncItems(db: DatabaseSync, items: readonly Item[]): void {
	const upsert = db.prepare(`
		INSERT INTO items (
			code, kind, name, position,
			weight, volume, durability_max, shape
		)
		VALUES (
			:code, :kind, :name, :position,
			:weight, :volume, :durabilityMax, :shape
		)
		ON CONFLICT (code) DO UPDATE SET
			kind = excluded.kind,
			name = excluded.name,
			position = excluded.position,
			weight = excluded.weight,
			volume = excluded.volume,
			durability_max = excluded.durability_max,
			shape = excluded.shape
		RETURNING id
	`);
	db.exec("DELETE FROM item_effects; DELETE FROM consumables");
	db.exec("DELETE FROM containers");
	for (const [position, item] of items.entries()) {
		const { abilities, ...columns } = item;
		const row = upsert.get({ ...columns, position });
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
			const { action, effects, digestTime } = ability;
			db.prepare(`
				INSERT INTO consumables (
					item_id, action, digest_time
				)
				VALUES (?, ?, ?)
			`).run(itemId, action, digestTime);
			insertEffects(db, itemId, effects);
			return;
		}
		case "container": {
			const { width, height, maxLoad } = ability;
			db.prepare(`
				INSERT INTO containers (
					item_id, width, height, max_load
				)
				VALUES (?, ?, ?, ?)
			`).run(itemId, width, height, maxLoad);
			return;
		}
		default:
			unreachable(ability);
	}
}

function insertEffects(
	db: DatabaseSync,
	itemId: number,
	effects: readonly Effect[],
): void {
	const insert = db.prepare(`
		INSERT INTO item_effects (
			item_id, stat_id, position, mode, amount
		)
		SELECT :itemId, id, :position, :mode, :amount
		FROM stats WHERE code = :stat
	`);
	for (const [position, effect] of effects.entries()) {
		insert.run({ itemId, position, ...effect });
	}
}

export function readItems(db: DatabaseSync): readonly Item[] {
	const result = parseItems({
		items: textRows(
			db,
			`
			SELECT code, name, kind, weight, volume,
				coalesce(durability_max, '') AS durability_max,
				shape
			FROM items ORDER BY position
			`,
		),
		consumables: textRows(
			db,
			`
			SELECT code AS item_code, action, digest_time
			FROM consumables JOIN items ON items.id = item_id
			`,
		),
		containers: textRows(
			db,
			`
			SELECT code AS item_code, width, height, max_load
			FROM containers JOIN items ON items.id = item_id
			`,
		),
		item_effects: textRows(
			db,
			`
			SELECT items.code AS item_code, stats.code AS stat,
				mode, amount
			FROM item_effects
			JOIN items ON items.id = item_id
			JOIN stats ON stats.id = stat_id
			ORDER BY item_effects.position
			`,
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}
