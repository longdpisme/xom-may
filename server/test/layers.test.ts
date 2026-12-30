import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

test.each([
	["core", []],
	["protocol", ["core"]],
	["cli", ["core", "protocol"]],
	["server", ["core", "protocol"]],
])("%s uses only the layers below it", (folder, layers) => {
	expect(importedLayers(folder)).toEqual(layers);
	expect(declaredLayers(folder)).toEqual(layers);
});

function importedLayers(folder: string): readonly string[] {
	const source = join(ROOT, folder, "src");
	const names = readdirSync(source, { recursive: true, encoding: "utf8" })
		.filter((path) => path.endsWith(".ts"))
		.map((path) => readFileSync(join(source, path), "utf8"))
		.flatMap((code) => [
			...code.matchAll(
				/"(?:@city\/|(?:\.\.\/)+)(core|protocol|cli|server)\b/g,
			),
		])
		.map(([, layer = ""]) => layer);
	return [...new Set(names)].sort();
}

function declaredLayers(folder: string): readonly string[] {
	const path = join(ROOT, folder, "package.json");
	const { dependencies = {} } = JSON.parse(readFileSync(path, "utf8"));
	return Object.keys(dependencies)
		.filter((name) => name.startsWith("@city/"))
		.map((name) => name.slice("@city/".length))
		.sort();
}
