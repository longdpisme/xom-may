import type { DatabaseSync } from "node:sqlite";
import type { Row } from "@city/core";

// Cells as text, like those of a CSV file, so both pass the same checks.
export function textRows(db: DatabaseSync, query: string): readonly Row[] {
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
