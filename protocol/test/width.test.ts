import { expect, test } from "vitest";
import { displayWidth, padName } from "../src/index.ts";

test("the | after a name stands in one column, whatever the name", () => {
	const names = ["Na", "Mận", "Nguyễn Văn An Bì", "李小龙"];
	expect(names.map((name) => displayWidth(padName(name)))).toEqual([
		16, 16, 16, 16,
	]);
});
