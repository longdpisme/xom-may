import type { BodyView, Response } from "@city/protocol";
import { expect, test } from "vitest";
import type { Send } from "../src/client.ts";
import { lastFrame, runCli } from "./harness.ts";

const POINT = 14400;

function fakeSend(waterParts: number, name = "Na"): Send {
	const gauge = {
		points: 100,
		trend: "down",
		perMinute: -199.75 * POINT,
	} as const;
	const big = { ...gauge, parts: 100 * POINT, pending: 100 * POINT };
	const body: BodyView = {
		id: "na",
		name,
		activity: "walk",
		tired: true,
		gauges: [
			{ ...big, stat: "food" },
			{ ...big, stat: "water", parts: waterParts },
			{ ...big, stat: "energy" },
			{ ...big, stat: "stamina" },
		],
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

test("the chart shows from 95 columns, never a color code", async () => {
	const send = fakeSend(50 * POINT);
	const narrow = await watchFake(send, { columns: 94 });
	expect(narrow.out).not.toMatch(/[▁-▇]| 99\.00/);
	const wide = await watchFake(send, { columns: 95 });
	expect(lastFrame(wide.out)[1]).toMatch(/ 99\.00 .{10} 100\.00│$/);
	expect(narrow.out + wide.out).not.toMatch(/\x1b\[[\d;]*m/);
});

test.each(["Na", "Nguyễn Văn An Bì", "李".repeat(16)])(
	"70 columns: no line is wider, bars and numbers stay (%s)",
	async (name) => {
		const { out } = await watchFake(fakeSend(50 * POINT, name), {
			columns: 70,
		});
		const frame = lastFrame(out);
		expect(frame).toHaveLength(6);
		const widths = frame.map(
			(line) =>
				line.length + (line.match(/李/g)?.length ?? 0),
		);
		expect(new Set(widths)).toEqual(new Set([68]));
		expect(frame[2]).toMatch(
			/█{20} {2}50\.00 -199\.75\/min {2}digesting 100\.00/,
		);
	},
);
