import { readFileSync } from "node:fs";
import {
	parseRatings,
	parseSpace,
	parseStats,
	type RatingTable,
	type Row,
	type Rows,
	type SpaceTable,
	type Stats,
	type StatTable,
} from "../src/index.ts";

// The numbers of the game itself: what the specs promise is tested
// against the files that people edit. No cell there needs quotes.
function readRows(table: StatTable | RatingTable | SpaceTable): readonly Row[] {
	const url = new URL(`../../data/${table}.csv`, import.meta.url);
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
	stats: readRows("stats"),
	thresholds: readRows("thresholds"),
};

export function statsFrom(rows: Rows<StatTable>): Stats {
	const result = parseStats(rows);
	if (result.kind === "error") {
		throw new Error(JSON.stringify(result.error));
	}
	return result.value;
}

export const STATS = statsFrom(STAT_ROWS);

export const RATING_ROWS = { ratings: readRows("ratings") };
const parsed = parseRatings(RATING_ROWS);
if (parsed.kind === "error") {
	throw new Error(JSON.stringify(parsed.error));
}
export const RATINGS = parsed.value;

export const SPACE_ROWS: Rows<SpaceTable> = {
	places: readRows("places"),
	doors: readRows("doors"),
	gaits: readRows("gaits"),
	actions: readRows("actions"),
};
const space = parseSpace(SPACE_ROWS);
if (space.kind === "error") {
	throw new Error(JSON.stringify(space.error));
}
export const SPACE = space.value;
