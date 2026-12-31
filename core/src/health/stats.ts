export const ACTIVITIES = ["stand", "walk", "run", "sleep", "train"] as const;
export type Activity = (typeof ACTIVITIES)[number];

// Each stat with its thresholds, lowest first. The rules below name
// them, so a new one needs code. All numbers come from outside.
export const STAT_THRESHOLDS = {
	satiety: ["fed"],
	hydration: [],
	energy: ["tired"],
	stamina: [],
	fat: ["thin", "heavy"],
	muscle: ["faint", "thin", "muscular"],
	blood: ["dead", "faint", "wake", "weak", "dizzy"],
	heart_rate: ["dizzy"],
	temperature: ["cold", "overheated"],
	hygiene: ["smelly"],
	alcohol: ["drunk", "faint", "dead"],
	toxin: ["sick", "severe", "faint", "dead"],
} as const;

export type StatCode = keyof typeof STAT_THRESHOLDS;
export const STAT_CODES = Object.keys(STAT_THRESHOLDS) as readonly StatCode[];
export type ThresholdCode<S extends StatCode> =
	(typeof STAT_THRESHOLDS)[S][number];

// The ones that ask for food, drink or sleep when they are empty.
export const NEED_CODES = ["satiety", "hydration", "energy"] as const;
export type NeedCode = (typeof NEED_CODES)[number];

// How an item acts on a stat while it is digested.
// add: this many points in total, bit by bit, or fewer when negative.
// shift: the level the stat is pulled to moves by this many points.
// boost: the stat gains this many percent faster.
export const EFFECT_MODES = ["add", "shift", "boost"] as const;
// Of one effect, up or down.
export const MAX_AMOUNT = 100;
export type EffectMode = (typeof EFFECT_MODES)[number];
export type Effect = {
	readonly stat: StatCode;
	readonly mode: EffectMode;
	readonly amount: number;
};

// What one stat is, the same for every body. Points, not parts: one
// point is one unit, like 1 kg.
export type StatOf<S extends StatCode> = {
	readonly code: S;
	readonly name: string;
	readonly unit: string;
	// Digits after the point on screen. Thresholds compare with the
	// number on screen.
	readonly decimals: number;
	// Off: stays at start, hidden, and no rule can move it.
	readonly enabled: boolean;
	readonly min: number;
	readonly max: number;
	readonly start: number;
	// null: a respawn leaves it as it is.
	readonly respawn: number | null;
	// Points a minute, before the body speeds them up or slows them down.
	readonly rates: Readonly<Record<Activity, number>>;
	// Percent of the distance to start that is made up each minute.
	readonly pull: number;
	readonly thresholds: Readonly<Record<ThresholdCode<S>, number>>;
};
export type Stat = { readonly [S in StatCode]: StatOf<S> }[StatCode];

// Keys are in display order.
export type Stats = { readonly [S in StatCode]: StatOf<S> };

// The value of every stat in one body, in parts.
export type StatValues = Readonly<Record<StatCode, number>>;

export function listStats(stats: Stats): readonly Stat[] {
	return Object.values(stats).filter(({ enabled }) => enabled);
}

export function mapStats<T>(
	toValue: (code: StatCode) => T,
): Readonly<Record<StatCode, T>> {
	return Object.fromEntries(
		STAT_CODES.map((code) => [code, toValue(code)]),
	) as Readonly<Record<StatCode, T>>;
}
