import { type Body, isEmpty, newBody, shownPoints } from "./body.ts";
import {
	fatPercentOf,
	has,
	isDizzy,
	isTired,
	STANDARD_HEIGHT,
} from "./signs.ts";
import type { Stats } from "./stats.ts";

export const RATING_CODES = ["speed", "strength", "endurance"] as const;
export type RatingCode = (typeof RATING_CODES)[number];

export const RATING_LOSSES = [
	"hungry",
	"tired",
	"dizzy",
	"drunk",
	"sick",
] as const;
export type RatingLoss = (typeof RATING_LOSSES)[number];

// How the body makes one rating. All numbers come from outside.
export type Rating = {
	readonly code: RatingCode;
	readonly name: string;
	// Of a new body of standard height.
	readonly start: number;
	// Points for each kg of muscle, percent of fat and centimeter of
	// height above that body.
	readonly muscle: number;
	readonly bodyFat: number;
	readonly height: number;
	// Percent lost in each condition.
	readonly losses: Readonly<Record<RatingLoss, number>>;
	// Percent lost when carrying the most the body can.
	readonly loaded: number;
};

export type RatingView = {
	readonly code: RatingCode;
	readonly name: string;
	readonly points: number;
};

const MAX_RATING = 99;
const MAX_LOSS = 80;

// Never stored: always what the body can do right now. load: percent of
// the most it can carry.
export function ratingsOf(
	body: Body,
	height: number,
	load: number,
	stats: Stats,
	ratings: readonly Rating[],
): readonly RatingView[] {
	const muscle = shownPoints(body, stats, "muscle") - stats.muscle.start;
	const fat =
		fatPercentOf(body, height) -
		fatPercentOf(newBody(stats), STANDARD_HEIGHT);
	const extraHeight = height - STANDARD_HEIGHT;
	const active = activeLosses(body, stats);
	return ratings.map(({ code, name, ...rating }) => {
		const shape =
			rating.start +
			rating.muscle * muscle +
			rating.bodyFat * fat +
			rating.height * extraHeight;
		const lost = active.reduce(
			(sum, loss) => sum + rating.losses[loss],
			(rating.loaded * load) / 100,
		);
		const share = 1 - Math.min(MAX_LOSS, lost) / 100;
		const points = Math.round(shape * share);
		return {
			code,
			name,
			points: Math.min(MAX_RATING, Math.max(0, points)),
		};
	});
}

// One rating. 0 when the table lacks it.
export function pointsOf(
	code: RatingCode,
	body: Body,
	height: number,
	load: number,
	stats: Stats,
	ratings: readonly Rating[],
): number {
	const rating = ratings.filter((entry) => entry.code === code);
	return ratingsOf(body, height, load, stats, rating)[0]?.points ?? 0;
}

function activeLosses(body: Body, stats: Stats): readonly RatingLoss[] {
	const active: Readonly<Record<RatingLoss, boolean>> = {
		hungry: isEmpty(body, stats, "satiety"),
		tired: isTired(body, stats),
		dizzy: isDizzy(body, stats),
		drunk: has(body, stats, "drunk"),
		sick: has(body, stats, "sick"),
	};
	return RATING_LOSSES.filter((loss) => active[loss]);
}
