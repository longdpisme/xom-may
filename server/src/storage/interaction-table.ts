import type { DatabaseSync } from "node:sqlite";
import {
	type InteractionEffect,
	type InteractionRule,
	MM_PER_METER,
	parseInteractions,
	unreachable,
} from "@city/core";
import { textRows } from "./text-rows.ts";

// Nothing points here, so all is written again. Meters, like the file.
export function syncInteractions(
	db: DatabaseSync,
	rules: readonly InteractionRule[],
): void {
	db.exec("DELETE FROM interactions");
	const insert = db.prepare(`
		INSERT INTO interactions (
			code, position, name, range_m, stamina_cost,
			effect, amount
		)
		VALUES (?, ?, ?, ?, ?, ?, ?)
	`);
	for (const [position, rule] of rules.entries()) {
		const { code, name, range, staminaCost, effect } = rule;
		insert.run(
			code,
			position,
			name,
			range / MM_PER_METER,
			staminaCost,
			effect.kind,
			amountOf(effect),
		);
	}
}

function amountOf(effect: InteractionEffect): number | null {
	switch (effect.kind) {
		case "push":
			return effect.distance / MM_PER_METER;
		case "injure":
			return effect.force;
		case "none":
		case "use_item":
		case "revive":
			return null;
		default:
			return unreachable(effect);
	}
}

export function readInteractions(db: DatabaseSync): readonly InteractionRule[] {
	const result = parseInteractions({
		interactions: textRows(
			db,
			`
			SELECT code, name, range_m, stamina_cost, effect,
				coalesce(amount, '') AS amount
			FROM interactions ORDER BY position
			`,
		),
	});
	if (result.kind === "error") {
		throw new Error("bad row in table interactions");
	}
	return result.value;
}
