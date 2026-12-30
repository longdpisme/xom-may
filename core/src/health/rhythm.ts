// All times in game minutes. "at" counts from the start of the world,
// start is a minute of the day.
export type Rhythm = {
	readonly start: number;
	readonly asleepAt: number | null;
	readonly shiftedAt: number | null;
};

const HOUR = 60;
export const DAY = 24 * HOUR;
const WINDOW = 8 * HOUR;
const LONG_SLEEP = 4 * HOUR;
const MAX_SHIFT = HOUR;
// Not 24: who gets up a bit earlier each day would miss a shift.
const SHIFT_PAUSE = 20 * HOUR;

export function newRhythm(): Rhythm {
	return { start: 22 * HOUR, asleepAt: null, shiftedAt: null };
}

export function isInWindow({ start }: Rhythm, now: number): boolean {
	return modulo(now - start, DAY) < WINDOW;
}

export function fallAsleep(rhythm: Rhythm, now: number): Rhythm {
	return { ...rhythm, asleepAt: now };
}

export function forgetSleep(rhythm: Rhythm): Rhythm {
	return rhythm.asleepAt === null
		? rhythm
		: { ...rhythm, asleepAt: null };
}

// The window follows the hour this sleep began.
export function wakeUp(rhythm: Rhythm, now: number): Rhythm {
	const { start, asleepAt, shiftedAt } = rhythm;
	const awake = { ...rhythm, asleepAt: null };
	if (asleepAt === null || now - asleepAt < LONG_SLEEP) {
		return awake;
	}
	if (shiftedAt !== null && now - shiftedAt < SHIFT_PAUSE) {
		return awake;
	}
	const ahead = modulo(asleepAt - start, DAY);
	const nearest = ahead <= DAY / 2 ? ahead : ahead - DAY;
	const shift = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, nearest));
	return shift === 0
		? awake
		: {
				...awake,
				start: modulo(start + shift, DAY),
				shiftedAt: now,
			};
}

function modulo(value: number, size: number): number {
	return ((value % size) + size) % size;
}
