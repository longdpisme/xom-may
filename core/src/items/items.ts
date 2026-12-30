import type { Nutrition } from "../health/index.ts";
import {
	type ConfigResult,
	fail,
	integer,
	ok,
	table,
} from "../shared/index.ts";

export type Item = Nutrition & { readonly name: string };

const CODE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseItems(data: unknown): ConfigResult<readonly Item[]> {
	const root = table(data, "", ["items"]);
	if (root.kind === "error") {
		return root;
	}
	if (!Array.isArray(root.value.items)) {
		return fail("items", { kind: "list" });
	}
	const items: Item[] = [];
	for (const [index, entry] of root.value.items.entries()) {
		const item = parseItem(entry, `items[${index + 1}]`);
		if (item.kind === "error") {
			return item;
		}
		if (items.some((other) => other.code === item.value.code)) {
			return fail(`${item.value.code}.code`, {
				kind: "duplicate-code",
			});
		}
		items.push(item.value);
	}
	return ok(items);
}

function parseItem(data: unknown, position: string): ConfigResult<Item> {
	const root = table(data, position, [
		"code",
		"name",
		"food",
		"water",
		"minutes",
	]);
	if (root.kind === "error") {
		return root;
	}
	const { code, name } = root.value;
	if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
		return fail(`${position}.code`, { kind: "item-code" });
	}
	if (typeof name !== "string" || name.trim() === "") {
		return fail(`${code}.name`, { kind: "text" });
	}
	const food = integer(root.value.food ?? 0, `${code}.food`, 0, 100);
	if (food.kind === "error") {
		return food;
	}
	const water = integer(root.value.water ?? 0, `${code}.water`, 0, 100);
	if (water.kind === "error") {
		return water;
	}
	if (food.value === 0 && water.value === 0) {
		return fail(code, { kind: "no-effect" });
	}
	const minutes = integer(root.value.minutes, `${code}.minutes`, 1, 120);
	if (minutes.kind === "error") {
		return minutes;
	}
	return ok({
		code,
		name: name.trim(),
		food: food.value,
		water: water.value,
		minutes: minutes.value,
	});
}
