import { parseName } from "../characters/index.ts";
import {
	type ConfigResult,
	fail,
	integer,
	ok,
	oneOf,
	table,
	yesNo,
} from "../shared/index.ts";
import { type ClockSettings, parseClock } from "../time/index.ts";

export type Settings = {
	readonly mainCharacter: string;
	readonly tickRate: number;
	readonly speed: number;
	readonly clock: ClockSettings;
	readonly checks: CheckSettings;
};
export type CheckSettings = {
	// false: whoever asks is trusted to be near enough.
	readonly range: boolean;
};

export const TICK_RATES: readonly number[] = [1, 2, 4, 5, 10, 20];
export const MAX_SPEED = 3600;

export function parseSettings(data: unknown): ConfigResult<Settings> {
	const root = table(data, "", [
		"main_character",
		"tick_rate",
		"speed",
		"clock",
		"checks",
	]);
	if (root.kind === "error") {
		return root;
	}
	const mainCharacter = characterName(
		root.value.main_character ?? "Na",
		"main_character",
	);
	if (mainCharacter.kind === "error") {
		return mainCharacter;
	}
	const tickRate = oneOf(
		root.value.tick_rate ?? 5,
		"tick_rate",
		TICK_RATES,
	);
	if (tickRate.kind === "error") {
		return tickRate;
	}
	const speed = integer(root.value.speed ?? 1, "speed", 1, MAX_SPEED);
	if (speed.kind === "error") {
		return speed;
	}
	const clock = parseClock(root.value.clock ?? {});
	if (clock.kind === "error") {
		return clock;
	}
	const checks = parseChecks(root.value.checks ?? {});
	if (checks.kind === "error") {
		return checks;
	}
	return ok({
		mainCharacter: mainCharacter.value,
		tickRate: tickRate.value,
		speed: speed.value,
		clock: clock.value,
		checks: checks.value,
	});
}

function parseChecks(data: unknown): ConfigResult<CheckSettings> {
	const root = table(data, "checks", ["range"]);
	if (root.kind === "error") {
		return root;
	}
	const range = yesNo(root.value.range ?? true, "checks.range");
	return range.kind === "error" ? range : ok({ range: range.value });
}

function characterName(value: unknown, where: string): ConfigResult<string> {
	const parsed =
		typeof value === "string"
			? parseName(value)
			: { kind: "bad-name" as const };
	return parsed.kind === "ok"
		? ok(parsed.name)
		: fail(where, { kind: "character-name" });
}
