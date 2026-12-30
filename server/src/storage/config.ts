import { readFileSync } from "node:fs";
import { parseSettings, type Settings } from "@city/core";
import { parse } from "smol-toml";
import type { Outcome } from "../game/index.ts";
import { attempt } from "./attempt.ts";
import { configErrorText } from "./config-error.ts";

export function loadSettings(path: string): Outcome<Settings> {
	const toml = attempt(() => parse(readFileSync(path, "utf8")));
	if (toml.kind === "error") {
		return {
			kind: "error",
			message: `Cannot read ${path}: ${toml.message}`,
		};
	}
	const result = parseSettings(toml.value);
	return result.kind === "ok"
		? result
		: {
				kind: "error",
				message: `${path}: ${configErrorText(result.error)}`,
			};
}
