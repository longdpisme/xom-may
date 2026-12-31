import { readFileSync } from "node:fs";
import {
	type InteractionTable,
	parseInteractions,
	parseRatings,
	parseStats,
	type RatingTable,
	type Row,
	type Rows,
	type Stats,
	type StatTable,
} from "../src/index.ts";

// The numbers of the game itself: what the specs promise is tested
// against the files that people edit. No cell there needs quotes.
function readRows(
	folder: "stats" | "interactions",
	table: StatTable | RatingTable | InteractionTable,
): readonly Row[] {
	const url = new URL(
		`../../data/${folder}/${table}.csv`,
		import.meta.url,
	);
	const [header = [], ...lines] = readFileSync(url, "utf8")
		.trim()
		.split("\n")
		.map((line) => line.split(","));
	return lines.map((cells) =>
		Object.fromEntries(
			header.map((column, index) => [
				column,
				cells[index] ?? "",
			]),
		),
	);
}

export const STAT_ROWS: Rows<StatTable> = {
	stats: readRows("stats", "stats"),
	thresholds: readRows("stats", "thresholds"),
};

export function statsFrom(rows: Rows<StatTable>): Stats {
	const result = parseStats(rows);
	if (result.kind === "error") {
		throw new Error(JSON.stringify(result.error));
	}
	return result.value;
}

export const STATS = statsFrom(STAT_ROWS);

export const RATING_ROWS = { ratings: readRows("stats", "ratings") };
const parsed = parseRatings(RATING_ROWS);
if (parsed.kind === "error") {
	throw new Error(JSON.stringify(parsed.error));
}
export const RATINGS = parsed.value;

export const INTERACTION_ROWS = readRows("interactions", "interactions");
const interactions = parseInteractions({ interactions: INTERACTION_ROWS });
if (interactions.kind === "error") {
	throw new Error(JSON.stringify(interactions.error));
}
export const INTERACTIONS = interactions.value;
