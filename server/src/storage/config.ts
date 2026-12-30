import { readFileSync } from "node:fs";
import {
	type ConfigError,
	type Item,
	parseItems,
	parseSettings,
	type Settings,
} from "@city/core";
import { parse } from "smol-toml";
import type { Outcome } from "../game/index.ts";
import { attempt } from "./attempt.ts";
import { configErrorText } from "./config-error.ts";

export function loadSettings(path: string): Outcome<Settings> {
	return loadConfig(path, parseSettings);
}

export function loadItems(path: string): Outcome<readonly Item[]> {
	return loadConfig(path, parseItems);
}

type Check<T> = (
	data: unknown,
) => { kind: "ok"; value: T } | { kind: "error"; error: ConfigError };

function loadConfig<T>(path: string, check: Check<T>): Outcome<T> {
	const toml = attempt(() => parse(readFileSync(path, "utf8")));
	if (toml.kind === "error") {
		return {
			kind: "error",
			message: `Cannot read ${path}: ${toml.message}`,
		};
	}
	const result = check(toml.value);
	return result.kind === "ok"
		? result
		: {
				kind: "error",
				message: `${path}: ${configErrorText(result.error)}`,
			};
}
