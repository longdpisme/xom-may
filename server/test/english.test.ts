import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const VIETNAMESE = /[À-ỹ]/u;

test("terminal text is English: no Vietnamese letter in the code", () => {
	const files = ["protocol/src", "cli/src", "server/src"].flatMap(
		(folder) =>
			readdirSync(join(ROOT, folder), {
				recursive: true,
				encoding: "utf8",
			})
				.filter((path) => path.endsWith(".ts"))
				.map((path) => join(ROOT, folder, path)),
	);
	expect(files.length).toBeGreaterThan(20);
	const wrong = files.filter((file) =>
		VIETNAMESE.test(readFileSync(file, "utf8")),
	);
	expect(wrong).toEqual([]);
	expect(
		["Đã dừng", "ngủ", "█ World paused"].map((text) =>
			VIETNAMESE.test(text),
		),
	).toEqual([true, true, false]);
});
