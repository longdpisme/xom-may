export {
	type Character,
	type CharacterCommand,
	type EventBody,
	MAX_NAME_LENGTH,
} from "./characters/index.ts";
export {
	type Activity,
	BODY_PARTS,
	type BodyPart,
	bleedOf,
	type Cause,
	type Condition,
	conditions,
	type Gauge,
	type Injury,
	type Life,
	PARTS_PER_POINT,
	type Physique,
	physique,
	STATS,
	type Stat,
	type Trend,
	toWholePoints,
	UNITS_PER_MINUTE,
} from "./health/index.ts";
export * from "./items/index.ts";
export {
	type ConfigError,
	type ConfigRule,
	isIntegerBetween,
	unreachable,
} from "./shared/index.ts";
export { type Clock, clockAt } from "./time/index.ts";
export * from "./world/index.ts";
