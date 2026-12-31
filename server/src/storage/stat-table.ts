import type { DatabaseSync } from "node:sqlite";
import { parseStats, type Stats } from "@city/core";
import { textRows } from "./text-rows.ts";

// Updates in place: the values of every character point to a stat. The
// codes never change, so there is none to delete.
export function syncStats(db: DatabaseSync, stats: Stats): void {
	const upsert = db.prepare(`
		INSERT INTO stats (
			code, position, name, unit, decimals, enabled,
			min, max, start, respawn,
			stand, walk, run, sleep, train, pull
		)
		VALUES (
			:code, :position, :name, :unit, :decimals, :enabled,
			:min, :max, :start, :respawn,
			:stand, :walk, :run, :sleep, :train, :pull
		)
		ON CONFLICT (code) DO UPDATE SET
			position = excluded.position,
			name = excluded.name,
			unit = excluded.unit,
			decimals = excluded.decimals,
			enabled = excluded.enabled,
			min = excluded.min,
			max = excluded.max,
			start = excluded.start,
			respawn = excluded.respawn,
			stand = excluded.stand,
			walk = excluded.walk,
			run = excluded.run,
			sleep = excluded.sleep,
			train = excluded.train,
			pull = excluded.pull
		RETURNING id
	`);
	const insert = db.prepare(
		"INSERT INTO thresholds (stat_id, code, points) VALUES (?, ?, ?)",
	);
	db.exec("DELETE FROM thresholds");
	for (const [position, stat] of Object.values(stats).entries()) {
		const { rates, thresholds, enabled, ...columns } = stat;
		const row = upsert.get({
			...columns,
			...rates,
			position,
			enabled: Number(enabled),
		});
		for (const [code, points] of Object.entries(thresholds)) {
			insert.run(Number(row?.id), code, points);
		}
	}
}

export function readStats(db: DatabaseSync): Stats {
	const result = parseStats({
		stats: textRows(
			db,
			`
			SELECT code, name, unit, decimals, min, max, start,
				iif(enabled, 'yes', 'no') AS enabled,
				coalesce(respawn, '') AS respawn,
				stand, walk, run, sleep, train, pull
			FROM stats ORDER BY position
			`,
		),
		thresholds: textRows(
			db,
			`
			SELECT stats.code AS stat, thresholds.code, points
			FROM thresholds JOIN stats ON stats.id = stat_id
			`,
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}
