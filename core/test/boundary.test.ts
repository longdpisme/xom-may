import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const CORE = fileURLToPath(new URL("../src", import.meta.url));
const HEALTH = join(CORE, "health");
const IMPORT = /(?:\bfrom|\bimport)\s*["'`]([^"'`]+)["'`]/g;
const BANNED: readonly (readonly [string, RegExp])[] = [
	["Date", /\bDate\b/],
	["Math.random", /\bMath\s*\.\s*random\b/],
	["import()", /\bimport\s*\(/],
	["class", /\bclass\s+\w+|\bclass\s*\{/],
	["require", /\brequire\s*\(/],
];

function violations(file: string, source: string): readonly string[] {
	const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
	const home = isInside(file, HEALTH) ? HEALTH : CORE;
	const imports = [...code.matchAll(IMPORT)]
		.map(([, path = ""]) => path)
		.filter(
			(path) =>
				!path.startsWith(".") ||
				!isInside(resolve(dirname(file), path), home),
		);
	const banned = BANNED.filter(([, pattern]) => pattern.test(code)).map(
		([name]) => name,
	);
	return [...imports, ...banned];
}

function isInside(path: string, folder: string): boolean {
	return !relative(folder, path).startsWith("..");
}

const files = readdirSync(CORE, { recursive: true, encoding: "utf8" })
	.filter((path) => path.endsWith(".ts"))
	.map((path) => join(CORE, path));

test("core imports nothing outside core, health nothing outside health", () => {
	expect(files.length).toBeGreaterThan(5);
	const found = files.map((file) => [
		file,
		violations(file, readFileSync(file, "utf8")),
	]);
	expect(found.filter(([, list]) => list?.length !== 0)).toEqual([]);
});

test.each([
	["world/world.ts", 'import x from "smol-toml";'],
	["world/world.ts", 'import { readFileSync } from "node:fs";'],
	[
		"world/world.ts",
		'import type { X } from "../../../cli/src/args.ts";',
	],
	["world/world.ts", 'export * from "../../../server/src/game/game.ts";'],
	["world/world.ts", 'import "node:net";'],
	["health/step.ts", 'import { clockAt } from "../time/index.ts";'],
	["world/world.ts", "const at = new Date();"],
	["world/world.ts", "const at = Date.now();"],
	["world/world.ts", "const x = Math.random();"],
	["world/world.ts", 'const x = await import("./clock.ts");'],
	["world/world.ts", "class World {}"],
])("the check catches %s: %s", (file, source) => {
	expect(violations(join(CORE, file), source)).toHaveLength(1);
});

test("core has no dependency", () => {
	const manifest = JSON.parse(
		readFileSync(join(CORE, "../package.json"), "utf8"),
	);
	expect(
		Object.keys(manifest).filter((key) =>
			/dependencies/i.test(key),
		),
	).toEqual([]);
});

test("core type check knows no Node and no browser types", () => {
	const read = (path: string) =>
		JSON.parse(readFileSync(join(CORE, path), "utf8"));
	const { compilerOptions } = read("../../tsconfig.base.json");
	expect(compilerOptions).toMatchObject({ types: [], lib: ["ES2024"] });
	expect(read("../tsconfig.json").compilerOptions).toBeUndefined();
});
