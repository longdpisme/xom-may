import type { ThingView } from "@city/core";
import { lengthText, type Response } from "@city/protocol";
import { carryingText, kgText, stateText } from "./views.ts";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const INDENT = "  ";

type Box = NonNullable<ThingView["box"]>;

export function thingLines(
	view: Extract<Response, { kind: "things" }>,
): readonly string[] {
	const { character, held, ground } = view;
	return [
		`${character.name}, ${stateText(character)}, ${carryingText(view)}`,
		"In hand:",
		...(held.length > 0
			? held.flatMap((thing) => thingBlock(thing, ""))
			: [`${INDENT}nothing`]),
		...(ground.length > 0 ? ["On the ground:"] : []),
		...ground.flatMap((thing) =>
			thingBlock(
				thing,
				`, ${lengthText(thing.distance)} away`,
			),
		),
	];
}

// The thing, then what is in it as a grid and a legend.
function thingBlock(thing: ThingView, note: string): readonly string[] {
	const { box } = thing;
	const lines =
		box === null
			? [`${labelOf(thing)}${note}`]
			: [
					`${labelOf(thing)}${note}, ${kgText(box.load)} inside of at most ${kgText(box.maxLoad)}`,
					...boxLines(box),
				];
	return lines.map((line) => `${INDENT}${line}`);
}

function boxLines(box: Box): readonly string[] {
	const marks = new Map(
		box.inside.flatMap(({ cells }, index) =>
			cells.map(({ x, y }) => [
				`${x},${y}`,
				LETTERS[index % LETTERS.length] ?? "",
			]),
		),
	);
	const columns = [...Array(box.width).keys()];
	const rows = [...Array(box.height).keys()].map((y) =>
		[y, ...columns.map((x) => marks.get(`${x},${y}`) ?? ".")].join(
			" ",
		),
	);
	const legend = box.inside.flatMap((thing, index) => {
		const [first = "", ...rest] = thingBlock(thing, "");
		const mark = LETTERS[index % LETTERS.length];
		return [`${mark} ${first.trimStart()}`, ...rest];
	});
	return [[" ", ...columns].join(" "), ...rows, ...legend].map(
		(line) => `${INDENT}${line}`,
	);
}

function labelOf({ id, code, name, weight }: ThingView): string {
	return `${code}:${id} ${name} ${kgText(weight)}`;
}
