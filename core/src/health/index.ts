export * from "./body.ts";
export { addMeal, calmMeals, type MealResult } from "./digestion.ts";
export { type EffectView, viewEffects } from "./effects.ts";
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
export {
	ALIVE,
	CAUSES,
	type Cause,
	type Faint,
	faintOf,
	type Life,
	nextLife,
} from "./life.ts";
export type { Moment } from "./rates.ts";
export {
	pointsOf,
	RATING_CODES,
	RATING_LOSSES,
	type Rating,
	type RatingCode,
	type RatingLoss,
	type RatingView,
	ratingsOf,
} from "./ratings.ts";
export {
	DAY,
	fallAsleep,
	forgetSleep,
	type Rhythm,
	wakeUp,
} from "./rhythm.ts";
export {
	AILMENTS,
	type Ailment,
	bmiOf,
	type Condition,
	conditions,
	fatPercentOf,
	has,
	isExhausted,
	isWeak,
	type Physique,
	physique,
	STANDARD_HEIGHT,
	weightOf,
} from "./signs.ts";
export * from "./stats.ts";
export {
	exert,
	type SetStatResult,
	type StepResult,
	setStat,
	step,
} from "./step.ts";
