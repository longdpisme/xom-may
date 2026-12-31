import type { DatabaseSync } from "node:sqlite";
import { parseRatings, type Rating } from "@city/core";
import { textRows } from "./text-rows.ts";

// Nothing points to a rating, so all of them are written again.
export function syncRatings(
	db: DatabaseSync,
	ratings: readonly Rating[],
): void {
	const insert = db.prepare(`
		INSERT INTO ratings (
			code, position, name, start, muscle, body_fat, height,
			hungry, tired, dizzy, drunk, sick, loaded
		)
		VALUES (
			:code, :position, :name, :start, :muscle, :bodyFat, :height,
			:hungry, :tired, :dizzy, :drunk, :sick, :loaded
		)
	`);
	db.exec("DELETE FROM ratings");
	for (const [position, rating] of ratings.entries()) {
		const { losses, ...columns } = rating;
		insert.run({ ...columns, ...losses, position });
	}
}

export function readRatings(db: DatabaseSync): readonly Rating[] {
	const result = parseRatings({
		ratings: textRows(
			db,
			`
			SELECT code, name, start, muscle, body_fat, height,
				hungry, tired, dizzy, drunk, sick, loaded
			FROM ratings ORDER BY position
			`,
		),
	});
	if (result.kind === "error") {
		throw new Error(`bad row in table ${result.error.table}`);
	}
	return result.value;
}
