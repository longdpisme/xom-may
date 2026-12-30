import { chmodSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const output = `${root}dist/game.js`;

await build({
	entryPoints: [`${root}cli/src/main.ts`],
	outfile: output,
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node26",
});
chmodSync(output, 0o755);
