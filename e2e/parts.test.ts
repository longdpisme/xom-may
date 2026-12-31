import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const IMPORT = /(?:\bfrom|\bimport)\s*\(?\s*["'`]([^"'`]+)["'`]/g;

// Folder: what it may import besides its own files.
const PARTS: Readonly<Record<string, readonly string[]>> = {
	"core/src/health": [],
	"core/src/shared": [],
	"core/src/time": ["core/src/health", "core/src/shared"],
	"core/src/items": ["core/src/health", "core/src/shared"],
	"core/src/stats": ["core/src/health", "core/src/shared"],
	"core/src/space": [],
	"core/src/things": [
		"core/src/items",
		"core/src/shared",
		"core/src/space",
	],
	"core/src/interactions": [
		"core/src/health",
		"core/src/items",
		"core/src/shared",
		"core/src/space",
		"core/src/things",
	],
	"core/src/characters": [
		"core/src/health",
		"core/src/interactions",
		"core/src/items",
		"core/src/shared",
		"core/src/space",
		"core/src/things",
	],
	"core/src/world": [
		"core/src/characters",
		"core/src/health",
		"core/src/interactions",
		"core/src/items",
		"core/src/shared",
		"core/src/space",
		"core/src/things",
		"core/src/time",
	],
	"server/src/game": ["@city/core", "@city/protocol", "node:crypto"],
	"server/src/http": ["@city/core", "@city/protocol", "node:http"],
	"server/src/storage": [
		"@city/core",
		"@city/protocol",
		"csv-parse/sync",
		"node:fs",
		"node:sqlite",
		"server/src/game",
		"smol-toml",
	],
};

// Another part is reached only through its index.ts.
function violations(file: string, source: string): readonly string[] {
	const home = partOf(file);
	const allowed = home === null ? Object.keys(PARTS) : PARTS[home];
	return [...source.matchAll(IMPORT)]
		.map(([, path = ""]) => path)
		.filter((path) => {
			if (!path.startsWith(".")) {
				return (
					home !== null &&
					!allowed?.includes(path)
				);
			}
			const target = join(dirname(file), path);
			const part = partOf(target);
			return part === null
				? home !== null
				: part !== home &&
						!(
							allowed?.includes(
								part,
							) &&
							target ===
								join(
									part,
									"index.ts",
								)
						);
		});
}

function partOf(file: string): string | null {
	return (
		Object.keys(PARTS).find((part) =>
			file.startsWith(part + sep),
		) ?? null
	);
}

const sources = ["core/src", "server/src"].flatMap((folder) =>
	readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
		.filter((path) => path.endsWith(".ts"))
		.map((path) => join(folder, path)),
);

test("each part imports only what it may, through index.ts", () => {
	const found = sources.map((file) => [
		file,
		violations(file, readFileSync(resolve(ROOT, file), "utf8")),
	]);
	expect(found.filter(([, list]) => list?.length !== 0)).toEqual([]);
});

test("every folder in core and server is a known part", () => {
	const folders = sources
		.map((file) => dirname(file))
		.filter((folder) => relative("core/src", folder) !== "")
		.filter((folder) => relative("server/src", folder) !== "");
	expect([...new Set(folders)].sort()).toEqual(Object.keys(PARTS).sort());
});

test.each([
	[
		"core/src/health/step.ts",
		'import type { Item } from "../items/index.ts";',
	],
	[
		"core/src/items/items.ts",
		'import { apply } from "../world/index.ts";',
	],
	[
		"core/src/world/save.ts",
		'import { slug } from "../characters/names.ts";',
	],
	["core/src/world/save.ts", 'import { apply } from "../index.ts";'],
	["core/src/index.ts", 'export * from "./world/world.ts";'],
	[
		"server/src/game/run.ts",
		'import { DatabaseSync } from "node:sqlite";',
	],
	["server/src/game/run.ts", 'import { readFileSync } from "node:fs";'],
	["server/src/game/run.ts", 'const db = await import("node:sqlite");'],
	[
		"server/src/game/run.ts",
		'import { openSave } from "../storage/index.ts";',
	],
	[
		"server/src/http/server.ts",
		'import { run } from "../game/index.ts";',
	],
	["server/src/start.ts", 'import { run } from "./game/run.ts";'],
])("the check catches %s: %s", (file, source) => {
	expect(violations(file, source)).toHaveLength(1);
});
