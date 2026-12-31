import type { BodyView, Response } from "@city/protocol";
import { expect, test } from "vitest";
import type { Send } from "../src/client.ts";
import { lastFrame, runCli } from "./harness.ts";

const POINT = 14_400_000;

function fakeSend(
	waterParts: number,
	name = "Na",
	state: Partial<BodyView> = {},
): Send {
	const gauge = {
		unit: "%",
		points: 100,
		min: 0,
		max: 100,
		trend: "down",
		perMinute: -199.75 * POINT,
	} as const;
	const big = { ...gauge, parts: 100 * POINT, pending: 100 * POINT };
	const body: BodyView = {
		id: 1,
		name,
		activity: "walk",
		life: { kind: "alive" },
		faint: null,
		physique: "muscular",
		conditions: ["hungry", "thirsty", "tired", "dizzy"],
		height: 165,
		weight: 61.8,
		sleepStart: 22 * 60,
		injuries: [],
		gauges: [
			{ ...big, stat: "satiety", name: "Satiety" },
			{
				...big,
				stat: "hydration",
				name: "Hydration",
				parts: waterParts,
			},
			{ ...big, stat: "energy", name: "Energy" },
			{ ...big, stat: "stamina", name: "Stamina" },
			{ ...big, stat: "fat", name: "Fat" },
			{ ...big, stat: "muscle", name: "Muscle" },
			{ ...big, stat: "blood", name: "Blood" },
		],
		...state,
	};
	const clock = {
		day: 12345,
		hour: 23,
		minute: 59,
		period: "night",
	} as const;
	const response: Response = {
		kind: "bodies",
		clock,
		tickRate: 1,
		bodies: [body],
	};
	return async () => ({
		kind: "ok",
		envelope: { session: "s", response },
	});
}

const watchFake = (send: Send, options: object) =>
	runCli(["body", "--watch"], 1, "/nowhere", () => {}, {
		send,
		...options,
	});

test("the chart shows from 100 columns, never a color code", async () => {
	const send = fakeSend(50 * POINT);
	const narrow = await watchFake(send, { columns: 99 });
	expect(narrow.out).not.toMatch(/[▁-▇]| 99\.00/);
	const wide = await watchFake(send, { columns: 100 });
	expect(lastFrame(wide.out)[3]).toMatch(/ 99\.00 .{10} 100\.00│$/);
	expect(narrow.out + wide.out).not.toMatch(/\x1b\[[\d;]*m/);
});

test.each(["Na", "Nguyễn Văn An Bì", "李".repeat(16)])(
	"75 columns: no line is wider, bars and numbers stay (%s)",
	async (name) => {
		const { out } = await watchFake(fakeSend(50 * POINT, name), {
			columns: 75,
		});
		const frame = lastFrame(out);
		expect(frame).toHaveLength(11);
		const widths = frame.map(
			(line) =>
				line.length + (line.match(/李/g)?.length ?? 0),
		);
		expect(new Set(widths)).toEqual(new Set([73]));
		expect(frame[4]).toMatch(
			/█{20} {2}50\.00 % {2}-199\.75\/min {2}digesting 100\.00/,
		);
	},
);

test("the longest cause of fainting still leaves a frame 73 wide", async () => {
	const send = fakeSend(POINT, "Nguyễn Văn An Bì", {
		faint: { cause: "blood-loss", reviving: true },
	});
	const { out } = await watchFake(send, { columns: 75 });
	const frame = lastFrame(out);
	expect(new Set(frame.map((line) => line.length))).toEqual(
		new Set([73]),
	);
	expect(frame[0]).toContain("unconscious from blood loss");
	expect(frame.slice(1, 3)).toEqual([
		`│ ${"muscular, hungry, thirsty, tired, dizzy".padEnd(69)} │`,
		`│ 165 cm, 61.8 kg${"sleep window 22:00-06:00".padStart(54)} │`,
	]);
});
