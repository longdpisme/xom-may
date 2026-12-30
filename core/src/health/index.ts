export * from "./body.ts";
export { type ConsumeResult, consume } from "./digestion.ts";
export { type Gauge, gauges, type Trend } from "./gauges.ts";
export {
	addInjury,
	BODY_PARTS,
	type BodyPart,
	bandage,
	bleedOf,
	type Care,
	HEAL_UNITS,
	type Injury,
	MAX_BLEED,
	MAX_INJURIES,
} from "./injuries.ts";
export { ALIVE, CAUSES, type Cause, type Life, nextLife } from "./life.ts";
export type { Moment } from "./rates.ts";
export {
	DAY,
	fallAsleep,
	forgetSleep,
	type Rhythm,
	wakeUp,
} from "./rhythm.ts";
export {
	type Condition,
	conditions,
	isWeak,
	type Physique,
	physique,
} from "./signs.ts";
export {
	type NeedStat,
	type SetStatResult,
	type StepResult,
	setStat,
	step,
} from "./step.ts";
