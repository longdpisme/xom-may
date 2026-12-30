import { execFile, spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { beforeAll, expect, onTestFinished, test } from "vitest";
import { makeFolder } from "./harness.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const exec = promisify(execFile);

beforeAll(async () => {
	await exec(process.execPath, ["scripts/build.ts"], { cwd: ROOT });
});

async function freePort(): Promise<number> {
	const server = createServer();
	await new Promise<void>((resolve) =>
		server.listen(0, "127.0.0.1", resolve),
	);
	const { port } = server.address() as AddressInfo;
	await new Promise((resolve) => server.close(resolve));
	return port;
}

test("the dev process and dist/game.js, run from another folder, work together", async () => {
	const folder = makeFolder();
	const env = {
		...process.env,
		PORT: String(await freePort()),
		SAVE: folder.save,
		EVENTS: folder.events,
		GAME_CONFIG: folder.selection,
	};
	const world = spawn(process.execPath, ["server/src/main.ts"], {
		cwd: ROOT,
		env,
	});
	onTestFinished(() => {
		world.kill("SIGKILL");
	});
	await new Promise((resolve) => world.stdout.once("data", resolve));
	const game = (...args: string[]) =>
		exec(process.execPath, [`${ROOT}dist/game.js`, ...args], {
			cwd: folder.dir,
			env,
		});
	expect((await game("char", "eat", "pho")).stdout).toContain(
		"consumed Phở",
	);
	expect((await game("body")).stdout).toContain("digesting 40");

	const second = exec(process.execPath, ["server/src/main.ts"], {
		cwd: ROOT,
		env,
	});
	await expect(second).rejects.toMatchObject({
		code: 1,
		stderr: expect.stringContaining("Port"),
	});

	const ended = new Promise((resolve) => world.once("exit", resolve));
	world.kill("SIGINT");
	expect(await ended).toBe(0);
	await expect(game("time")).rejects.toMatchObject({
		code: 1,
		stderr: expect.stringContaining("npm run dev"),
	});
});
