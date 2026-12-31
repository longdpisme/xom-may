export {
	type Character,
	type CharacterCommand,
	type EventBody,
	MAX_NAME_LENGTH,
} from "./characters/index.ts";
export {
	ACTIVITIES,
	type Activity,
	BODY_PARTS,
	type BodyPart,
	bleedOf,
	type Cause,
	type Condition,
	conditions,
	type Faint,
	faintOf,
	type Gauge,
	type Injury,
	type Life,
	listStats,
	PARTS_PER_POINT,
	type Physique,
	physique,
	STAT_CODES,
	type Stat,
	type StatCode,
	type Stats,
	type Trend,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./health/index.ts";
export * from "./items/index.ts";
export {
	type ConfigError,
	type ConfigRule,
	isIntegerBetween,
	type Row,
	type Rows,
	type TableError,
	type TableResult,
	unreachable,
} from "./shared/index.ts";
export * from "./stats/index.ts";
export { type Clock, clockAt } from "./time/index.ts";
export * from "./world/index.ts";
