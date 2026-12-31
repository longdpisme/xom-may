import { expect, test } from "vitest";
import { createSend, type Send } from "../cli/src/client.ts";
import { lastFrame, lines } from "../cli/test/harness.ts";
import { makeFolder, openCity } from "./harness.ts";

const HIDE = "\x1b[?25l";
const SHOW = "\x1b[?25h";

const chartOf = (frame: readonly string[], label: string) => {
	const line =
		frame.find((entry) => entry.startsWith(`│ ${label}`)) ?? "";
	const [, low = "", columns = "", high = ""] =
		/(\d+\.\d\d) +([▁-█]+) +(\d+\.\d\d)│$/.exec(line) ?? [];
	return { low, columns, high };
};

test("watching time redraws one line in place, Ctrl+C gives the cursor back", async () => {
	const city = await openCity();
	const { code, out } = await city.watch(["time", "--watch"], {
		seconds: 4,
	});
	expect(code).toBe(0);
	expect(out.startsWith(HIDE)).toBe(true);
	expect(out.endsWith(SHOW)).toBe(true);
	expect(out.match(/\x1b\[1A\r/g)).toHaveLength(3);
	expect(lastFrame(out)).toEqual(["Day 1, 06:01, daytime"]);
});

test("watching a body shows decimals, rate and pending", async () => {
	const city = await openCity();
	await city.game("body", "set", "hydration", "70");
	await city.game("world", "wait", "1m");
	await city.game("char", "eat", "com-tam");
	const frame = lastFrame((await city.watch(["body", "--watch"])).out);
	expect(frame[0]).toMatch(
		/^┌ Na, standing ─+ Day 1, 06:30, daytime ─┐$/,
	);
	expect(frame.find((line) => line.includes("Hydration"))).toMatch(
		/ 69\.50% +-0\.50\/min/,
	);
	expect(frame.find((line) => line.includes("Satiety"))).toMatch(
		/\+2\.00\/min {2}digesting 45\.00/,
	);
});

test("--log, or output to a file, adds a line a second and no control codes", async () => {
	const city = await openCity();
	const log = await city.watch(["body", "--watch", "--log"], {
		seconds: 3,
	});
	const file = await city.watch(["body", "--watch"], {
		seconds: 3,
		live: false,
	});
	for (const output of [log, file]) {
		expect(lines(output)).toHaveLength(3);
		expect(output.out).not.toContain("\x1b");
	}
	expect(lines(log)[1]).toBe(
		"Day 1, 06:00 | Na               | standing | average | 165cm, 61.8kg, BMI 22.7, 19.4% body fat | speed 60, strength 50, endurance 55 | satiety 79.99% (-0.25/min) | hydration 79.99% (-0.50/min) | energy 79.98% (-0.90/min) | stamina 100.00% (0.00/min) | blood 100.00% (0.00/min) | heart rate 70.00bpm (0.00/min) | temperature 37.00°C (0.00/min) | fat 12.00kg (0.00/min) | muscle 28.00kg (0.00/min) | hygiene 79.99% (-0.50/min) | alcohol 0.00% (0.00/min) | toxin 0.00% (0.00/min)",
	);
});

test("ten seconds of running: ten falling columns with the right ends", async () => {
	const city = await openCity();
	await city.game("char", "run");
	const { out } = await city.watch(["body", "--watch"], { seconds: 10 });
	const chart = chartOf(lastFrame(out), "Stamina");
	expect(chart).toMatchObject({ low: "91.00", high: "100.00" });
	expect(chart.columns).toHaveLength(10);
	expect(chart.columns).toBe(
		[...chart.columns].sort().reverse().join(""),
	);
	expect([chart.columns.at(0), chart.columns.at(-1)]).toEqual(["█", "▁"]);
});

test("a still stat is a flat chart; after 60 seconds only 60 columns stay", async () => {
	const city = await openCity();
	const { out } = await city.watch(["body", "--watch"], {
		seconds: 75,
		columns: 200,
	});
	expect(chartOf(lastFrame(out), "Stamina")).toEqual({
		low: "99.00",
		columns: "█".repeat(60),
		high: "100.00",
	});
});

test("na and man: both shown, in the typed order", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	const args = ["body", "--watch", "--char", "1,2"];
	const frame = lastFrame((await city.watch(args)).out);
	expect(
		frame
			.filter((line) => line.startsWith("┌"))
			.map((line) => line.slice(2, 5)),
	).toEqual(["Na,", "Mận"]);
	const log = lines(await city.watch([...args, "--log"], { seconds: 2 }));
	expect(log.map((line) => line.split(" | ")[1]?.trim())).toEqual([
		"Na",
		"Mận",
		"Na",
		"Mận",
	]);
});

test("--compact: same frame, no chart, however wide the screen is", async () => {
	const city = await openCity();
	const args = ["body", "--watch", "--compact"];
	const { out } = await city.watch(args, { seconds: 3, columns: 200 });
	const frame = lastFrame(out);
	expect(frame).toHaveLength(17);
	expect(new Set(frame.map((line) => line.length))).toEqual(
		new Set([75]),
	);
	expect(frame[7]).toMatch(
		/^│ Stamina {5}█{20} 100\.00% +0\.00\/min +│$/,
	);
	expect(out).not.toMatch(/[▁-▇]| 99\.00/);
	const narrow = await city.watch(args, { columns: 76 });
	expect(lines(narrow)[0]).toContain("Terminal is too small");
	const file = await city.watch(args, { live: false });
	expect(lines(file)[0]).toMatch(
		/^Day 1, .* \| Na +\| standing \| average \| 165cm/,
	);
});

test("76 columns, or narrowed to 76 midway: says so and prints lines", async () => {
	const city = await openCity();
	const narrow = await city.watch(["body", "--watch"], {
		columns: 76,
		seconds: 2,
	});
	expect(narrow.out).not.toContain("\x1b");
	expect(lines(narrow)[0]).toContain("Terminal is too small");
	expect(lines(narrow)).toHaveLength(3);
	const columns = (second: number) => (second < 2 ? 100 : 69);
	const { out } = await city.watch(["body", "--watch"], {
		columns,
		seconds: 4,
	});
	const [frames = "", rest = ""] = out.split(SHOW);
	expect(frames).toContain("┌ Na");
	expect(rest).toMatch(/^Terminal is too small.*\n(Day .*\n){2}$/);
});

test("the world stops or restarts while watching: an error, cursor back", async () => {
	const city = await openCity();
	const { code, out, err } = await city.watch(["body", "--watch"], {
		seconds: 9,
		at: { 2: city.stop },
	});
	expect([code, err]).toEqual([
		1,
		expect.stringContaining("Connection lost"),
	]);
	expect(out.endsWith(SHOW)).toBe(true);

	const [first, second] = [await openCity(), await openCity()];
	const sends = [
		createSend(first.port, never),
		createSend(second.port, never),
	];
	let calls = 0;
	const send: Send = (request, stop) => {
		calls += 1;
		return (sends[calls > 2 ? 1 : 0] as Send)(request, stop);
	};
	const restarted = await first.watch(["time", "--watch"], {
		seconds: 9,
		send,
	});
	expect([restarted.code, restarted.err]).toEqual([
		1,
		expect.stringContaining("Connection lost"),
	]);
});

const never = () => new AbortController().signal;

test("watching events: only new ones, in order; other ids see nothing", async () => {
	const city = await openCity();
	await city.game("char", "create", "Mận");
	const at = {
		1: async () => {
			await city.game("char", "eat", "pho");
			await city.game("char", "run");
		},
	};
	const mine = await city.watch(["event", "--watch"], {
		seconds: 103,
		at,
	});
	const expected = [
		"Day 1, 06:00 | Na               | used Phở bò, digesting +40% satiety, +10% hydration",
		"Day 1, 06:00 | Na               | started running",
		"Day 1, 06:50 | Na               | out of stamina, slowed to a walk",
	];
	expect(lines(mine)).toEqual(expected);
	const created = [
		"Day 1, 06:00 | Na               | created",
		"Day 1, 06:00 | Mận              | created",
	];
	expect(lines(await city.game("event"))).toEqual([
		...created,
		...expected,
	]);
	expect(city.terminal.slice(-5)).toEqual([...created, ...expected]);
	const other = await city.watch(["event", "--watch", "--char", "2"], {
		seconds: 3,
		at: { 1: () => city.game("char", "stand") },
	});
	expect(other.out).toBe("");
});

test("one look at events shows the latest 20", async () => {
	const city = await openCity();
	for (let i = 0; i < 15; i++) {
		await city.game("char", "walk");
		await city.game("char", "stand");
	}
	expect(lines(await city.game("event"))).toHaveLength(20);
});

test("1200 events between two asks: prints the newest 1000 and says 200 were missed", async () => {
	const city = await openCity();
	const burst = async () => {
		for (let i = 0; i < 600; i++) {
			await city.game("char", "walk");
			await city.game("char", "stand");
		}
	};
	const output = await city.watch(["event", "--watch"], {
		seconds: 3,
		at: { 1: burst },
	});
	expect(lines(output)).toHaveLength(1001);
	expect(lines(output)[0]).toContain("Missed 200 events");
});

test("20 ticks a second redraws at most 10 times a second", async () => {
	const settings = "tick_rate = 20\n";
	const city = await openCity(makeFolder(settings));
	const { out } = await city.watch(["time", "--watch"], { seconds: 2 });
	expect(out.match(/Day/g)?.length).toBeLessThanOrEqual(21);
	expect(lastFrame(out)).toEqual(["Day 1, 06:00, daytime"]);
});
