import type { DatabaseSync } from "node:sqlite";
import {
	type InteractionRules,
	MM_PER_METER,
	parseInteractions,
} from "@city/core";
import { textRows } from "./text-rows.ts";

// Nothing points here, so all is written again. Meters, like the file.
export function syncInteractions(
	db: DatabaseSync,
	rules: InteractionRules,
): void {
	db.exec("DELETE FROM interactions");
	const insert = db.prepare(`
		INSERT INTO interactions (
			code, position, name, range_m, stamina_cost
		)
		VALUES (?, ?, ?, ?, ?)
	`);
	for (const [position, rule] of Object.values(rules).entries()) {
		const { code, name, range, staminaCost } = rule;
		const meters = range / MM_PER_METER;
		insert.run(code, position, name, meters, staminaCost);
	}
}

export function readInteractions(db: DatabaseSync): InteractionRules {
	const result = parseInteractions({
		interactions: textRows(
			db,
			`
			SELECT code, name, range_m, stamina_cost
			FROM interactions ORDER BY position
			`,
		),
	});
	if (result.kind === "error") {
		throw new Error("bad row in table interactions");
	}
	return result.value;
}
