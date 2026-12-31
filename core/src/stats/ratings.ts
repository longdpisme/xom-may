import {
	RATING_CODES,
	RATING_LOSSES,
	type Rating,
	type RatingLoss,
} from "../health/index.ts";
import {
	bad,
	decimalCell,
	good,
	integerCell,
	isOneOf,
	parseRows,
	type Row,
	type RowResult,
	type Rows,
	type TableResult,
	tableError,
} from "../shared/index.ts";

export const RATING_TABLES = {
	ratings: [
		"code",
		"name",
		"start",
		"muscle",
		"body_fat",
		"height",
		...RATING_LOSSES,
		"loaded",
	],
} as const;

export type RatingTable = keyof typeof RATING_TABLES;

const MAX_NAME = 16;
const MAX_START = 99;
const MAX_FACTOR = 10;

export function parseRatings(
	rows: Rows<RatingTable>,
): TableResult<RatingTable, readonly Rating[]> {
	const ratings = parseRows(
		"ratings",
		rows.ratings,
		["code"],
		parseRating,
	);
	if (ratings.kind === "error") {
		return ratings;
	}
	const missing = RATING_CODES.filter(
		(code) => !ratings.value.some((rating) => rating.code === code),
	);
	return missing.length === 0
		? ratings
		: tableError("ratings", null, {
				kind: "missing-rows",
				rows: missing,
			});
}

function parseRating(row: Row): RowResult<Rating> {
	const { code } = row;
	const name = (row.name ?? "").trim();
	if (!isOneOf(RATING_CODES, code)) {
		return bad("code", { kind: "one-of", values: RATING_CODES });
	}
	if (name === "" || name.length > MAX_NAME) {
		return bad("name", { kind: "short-text", max: MAX_NAME });
	}
	const start = integerCell(row, "start", 0, MAX_START);
	if (start.kind === "error") {
		return start;
	}
	const factor = (column: string) =>
		decimalCell(row, column, -MAX_FACTOR, MAX_FACTOR);
	const muscle = factor("muscle");
	if (muscle.kind === "error") {
		return muscle;
	}
	const bodyFat = factor("body_fat");
	if (bodyFat.kind === "error") {
		return bodyFat;
	}
	const height = factor("height");
	if (height.kind === "error") {
		return height;
	}
	const losses = parseLosses(row);
	if (losses.kind === "error") {
		return losses;
	}
	const loaded = integerCell(row, "loaded", 0, 100);
	if (loaded.kind === "error") {
		return loaded;
	}
	return good({
		code,
		name,
		start: start.value,
		muscle: muscle.value,
		bodyFat: bodyFat.value,
		height: height.value,
		losses: losses.value,
		loaded: loaded.value,
	});
}

function parseLosses(row: Row): RowResult<Rating["losses"]> {
	const losses: [RatingLoss, number][] = [];
	for (const loss of RATING_LOSSES) {
		const percent = integerCell(row, loss, 0, 100);
		if (percent.kind === "error") {
			return percent;
		}
		losses.push([loss, percent.value]);
	}
	return good(Object.fromEntries(losses) as Record<RatingLoss, number>);
}
