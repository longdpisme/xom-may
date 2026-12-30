import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createWorld, decode, encode, type World } from "@city/core";
import type { Outcome, WorldStore } from "../game/index.ts";
import { attempt } from "./attempt.ts";

export function saveFile(path: string): WorldStore {
	return {
		load: () => loadWorld(path),
		save: (world) => saveWorld(path, world),
	};
}

function loadWorld(path: string): Outcome<World> {
	if (!existsSync(path)) {
		return { kind: "ok", value: createWorld() };
	}
	const text = attempt(() => readFileSync(path, "utf8"));
	if (text.kind === "error") {
		return {
			kind: "error",
			message: `Cannot read save file ${path}: ${text.message}`,
		};
	}
	const result = decode(text.value);
	return result.kind === "ok"
		? { kind: "ok", value: result.world }
		: {
				kind: "error",
				message: `Save file ${path} is corrupted at: ${result.where}`,
			};
}

// Rename is atomic: a crash halfway leaves the old save whole.
function saveWorld(path: string, world: World): Outcome<null> {
	const saved = attempt(() => {
		const draft = `${path}.tmp`;
		writeFileSync(draft, encode(world));
		renameSync(draft, path);
		return null;
	});
	return saved.kind === "ok"
		? saved
		: {
				kind: "error",
				message: `cannot save ${path}: ${saved.message}`,
			};
}
