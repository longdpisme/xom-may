import {
	bad,
	decimalCell,
	good,
	integerCell,
	isCode,
	isOneOf,
	parseRows,
	type Row,
	type RowResult,
	type Rows,
	type TableResult,
	tableError,
} from "../shared/index.ts";
import {
	ACTION_CODES,
	type Action,
	type ActionCode,
	type Door,
	GAIT_CODES,
	type Gait,
	type GaitCode,
	MM_PER_METER,
	PLACE_ROLES,
	type Place,
	type Space,
} from "./space.ts";

export const SPACE_TABLES = {
	places: ["code", "name", "role", "width", "height"],
	doors: ["place", "to", "x", "y"],
	gaits: ["code", "name", "slowest", "fastest"],
	actions: ["code", "name", "range", "stamina"],
} as const;

export type SpaceTable = keyof typeof SPACE_TABLES;

const MAX_NAME = 16;
// Meters.
const MIN_SIDE = 2;
const MAX_SIDE = 1000;
const MIN_RANGE = 0.1;
const MAX_RANGE = 100;
// Meters a second.
const MIN_PACE = 0.1;
const MAX_PACE = 20;
const MAX_STAMINA = 100;

export function parseSpace(
	rows: Rows<SpaceTable>,
): TableResult<SpaceTable, Space> {
	const places = parsePlaces(rows.places);
	if (places.kind === "error") {
		return places;
	}
	const doors = parseDoors(rows.doors, places.value);
	if (doors.kind === "error") {
		return doors;
	}
	const gaits = parseCoded("gaits", rows.gaits, GAIT_CODES, parseGait);
	if (gaits.kind === "error") {
		return gaits;
	}
	const actions = parseCoded(
		"actions",
		rows.actions,
		ACTION_CODES,
		parseAction,
	);
	if (actions.kind === "error") {
		return actions;
	}
	return {
		kind: "ok",
		value: {
			places: places.value,
			doors: doors.value,
			gaits: byCode<GaitCode, Gait>(gaits.value),
			actions: byCode<ActionCode, Action>(actions.value),
		},
	};
}

function parsePlaces(
	rows: readonly Row[],
): TableResult<"places", readonly Place[]> {
	const places = parseRows("places", rows, ["code"], parsePlace);
	if (places.kind === "error") {
		return places;
	}
	const wrong = PLACE_ROLES.find(
		(role) =>
			places.value.filter((place) => place.role === role)
				.length !== 1,
	);
	return wrong === undefined
		? places
		: tableError("places", null, { kind: "one-role", role: wrong });
}

function parsePlace(row: Row): RowResult<Place> {
	const { code = "", role = "" } = row;
	if (!isCode(code)) {
		return bad("code", { kind: "code" });
	}
	const name = nameCell(row);
	if (name.kind === "error") {
		return name;
	}
	if (role !== "" && !isOneOf(PLACE_ROLES, role)) {
		return bad("role", { kind: "one-of", values: PLACE_ROLES });
	}
	const width = lengthCell(row, "width", MIN_SIDE, MAX_SIDE);
	if (width.kind === "error") {
		return width;
	}
	const height = lengthCell(row, "height", MIN_SIDE, MAX_SIDE);
	if (height.kind === "error") {
		return height;
	}
	return good({
		code,
		name: name.value,
		role: role === "" ? null : role,
		width: width.value,
		height: height.value,
	});
}

function parseDoors(
	rows: readonly Row[],
	places: readonly Place[],
): TableResult<"doors", readonly Door[]> {
	const doors = parseRows("doors", rows, ["place", "to"], (row) =>
		parseDoor(row, places),
	);
	if (doors.kind === "error") {
		return doors;
	}
	const oneWay = doors.value.findIndex(
		({ place, to }) =>
			!doors.value.some(
				(back) =>
					back.place === to && back.to === place,
			),
	);
	return oneWay === -1
		? doors
		: tableError(
				"doors",
				{ row: oneWay, column: "to" },
				{ kind: "one-way-door" },
			);
}

function parseDoor(row: Row, places: readonly Place[]): RowResult<Door> {
	const place = places.find(({ code }) => code === row.place);
	if (place === undefined) {
		const values = places.map(({ code }) => code);
		return bad("place", { kind: "one-of", values });
	}
	const others = places
		.map(({ code }) => code)
		.filter((code) => code !== place.code);
	const { to } = row;
	if (!isOneOf(others, to)) {
		return bad("to", { kind: "one-of", values: others });
	}
	const x = lengthCell(row, "x", 0, place.width / MM_PER_METER);
	if (x.kind === "error") {
		return x;
	}
	const y = lengthCell(row, "y", 0, place.height / MM_PER_METER);
	if (y.kind === "error") {
		return y;
	}
	return good({ place: place.code, to, x: x.value, y: y.value });
}

// A table with exactly one line for each code.
function parseCoded<T extends SpaceTable, C extends string, V>(
	table: T,
	rows: readonly Row[],
	codes: readonly C[],
	parse: (row: Row, code: C, name: string) => RowResult<V>,
): TableResult<T, readonly V[]> {
	const values = parseRows(table, rows, ["code"], (row) => {
		if (!isOneOf(codes, row.code)) {
			return bad("code", { kind: "one-of", values: codes });
		}
		const name = nameCell(row);
		return name.kind === "error"
			? name
			: parse(row, row.code, name.value);
	});
	if (values.kind === "error") {
		return values;
	}
	const missing = codes.filter(
		(code) => !rows.some((row) => row.code === code),
	);
	return missing.length === 0
		? values
		: tableError(table, null, {
				kind: "missing-rows",
				rows: missing,
			});
}

function parseGait(row: Row, code: GaitCode, name: string): RowResult<Gait> {
	const slowest = decimalCell(row, "slowest", MIN_PACE, MAX_PACE);
	if (slowest.kind === "error") {
		return slowest;
	}
	const fastest = decimalCell(row, "fastest", slowest.value, MAX_PACE);
	if (fastest.kind === "error") {
		return fastest;
	}
	return good({
		code,
		name,
		slowest: slowest.value,
		fastest: fastest.value,
	});
}

function parseAction(
	row: Row,
	code: ActionCode,
	name: string,
): RowResult<Action> {
	const range = lengthCell(row, "range", MIN_RANGE, MAX_RANGE);
	if (range.kind === "error") {
		return range;
	}
	const stamina = integerCell(row, "stamina", 0, MAX_STAMINA);
	if (stamina.kind === "error") {
		return stamina;
	}
	return good({
		code,
		name,
		range: range.value,
		stamina: stamina.value,
	});
}

function nameCell(row: Row): RowResult<string> {
	const name = (row.name ?? "").trim();
	return name === "" || name.length > MAX_NAME
		? bad("name", { kind: "short-text", max: MAX_NAME })
		: good(name);
}

// Meters in the file, millimeters in the game.
function lengthCell(
	row: Row,
	column: string,
	min: number,
	max: number,
): RowResult<number> {
	const meters = decimalCell(row, column, min, max);
	return meters.kind === "error"
		? meters
		: good(Math.round(meters.value * MM_PER_METER));
}

function byCode<C extends string, V extends { readonly code: C }>(
	values: readonly V[],
): Readonly<Record<C, V>> {
	return Object.fromEntries(
		values.map((value) => [value.code, value]),
	) as Record<C, V>;
}
