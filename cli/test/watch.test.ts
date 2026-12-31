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
		decimals: 0,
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
		fatPercent: 19.4,
		bmi: 22.7,
		carried: 0,
		carryLimit: 50,
		ratings: [
			{ code: "speed", name: "Speed", points: 99 },
			{ code: "strength", name: "Strength", points: 99 },
			{ code: "endurance", name: "Endurance", points: 99 },
		],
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
			{ ...big, stat: "blood", name: "Blood" },
			{
				...big,
				stat: "heart_rate",
				name: "Heart rate",
				unit: "bpm",
			},
			{
				...big,
				stat: "temperature",
				name: "Temperature",
				unit: "°C",
			},
			{ ...big, stat: "fat", name: "Fat", unit: "kg" },
			{ ...big, stat: "muscle", name: "Muscle", unit: "kg" },
			{ ...big, stat: "hygiene", name: "Hygiene" },
			{ ...big, stat: "alcohol", name: "Alcohol" },
			{ ...big, stat: "toxin", name: "Toxin" },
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

test("the chart shows from 102 columns, never a color code", async () => {
	const send = fakeSend(50 * POINT);
	const narrow = await watchFake(send, { columns: 101 });
	expect(narrow.out).not.toMatch(/[▁-▇]| 99\.00/);
	const wide = await watchFake(send, { columns: 102 });
	expect(lastFrame(wide.out)[4]).toMatch(/ 99\.00 .{10} 100\.00│$/);
	expect(narrow.out + wide.out).not.toMatch(/\x1b\[[\d;]*m/);
});

test.each(["Na", "Nguyễn Văn An Bì", "李".repeat(16)])(
	"77 columns: no line is wider, bars and numbers stay (%s)",
	async (name) => {
		const { out } = await watchFake(fakeSend(50 * POINT, name), {
			columns: 77,
		});
		const frame = lastFrame(out);
		expect(frame).toHaveLength(17);
		const widths = frame.map(
			(line) =>
				line.length + (line.match(/李/g)?.length ?? 0),
		);
		expect(new Set(widths)).toEqual(new Set([75]));
		expect(frame[5]).toMatch(
			/█{20} {2}50\.00% {3}-199\.75\/min {2}digesting 100\.00/,
		);
	},
);

test("the longest cause of fainting still leaves a frame 75 wide", async () => {
	const send = fakeSend(POINT, "Nguyễn Văn An Bì", {
		faint: { cause: "blood-loss", reviving: true },
	});
	const { out } = await watchFake(send, { columns: 77 });
	const frame = lastFrame(out);
	expect(new Set(frame.map((line) => line.length))).toEqual(
		new Set([75]),
	);
	expect(frame[0]).toContain("unconscious from blood loss");
	const size = "165cm, 61.8kg, BMI 22.7, 19.4% body fat";
	const ratings = "speed 99, strength 99, endurance 99";
	const window = "sleep window 22:00-06:00".padStart(71 - ratings.length);
	expect(frame.slice(1, 4)).toEqual([
		`│ ${"muscular, hungry, thirsty, tired, dizzy".padEnd(71)} │`,
		`│ ${size.padEnd(71)} │`,
		`│ ${ratings}${window} │`,
	]);
});

test("every bad sign at once: the line is cut, the frame stays whole", async () => {
	const send = fakeSend(POINT, "Na", {
		conditions: [
			"hungry",
			"thirsty",
			"exhausted",
			"dizzy",
			"drunk",
			"sick",
			"overheated",
			"smelly",
		],
	});
	const { out } = await watchFake(send, { columns: 77 });
	const frame = lastFrame(out);
	expect(frame[1]).toMatch(/ drunk, sick, overheated, … │$/);
	expect(new Set(frame.map((line) => line.length))).toEqual(
		new Set([75]),
	);
});
