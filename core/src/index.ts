export { type Character, MAX_NAME_LENGTH } from "./characters/index.ts";
export {
	type Activity,
	type Gauge,
	gauges,
	isTired,
	PARTS_PER_POINT,
	STATS,
	type Stat,
	type Trend,
	toWholePoints,
} from "./health/index.ts";
export { type Item, parseItems } from "./items/index.ts";
export {
	type ConfigError,
	type ConfigRule,
	isIntegerBetween,
	unreachable,
} from "./shared/index.ts";
export { type Clock, clockAt } from "./time/index.ts";
export * from "./world/index.ts";
