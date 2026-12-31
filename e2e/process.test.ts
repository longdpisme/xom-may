import { execFile, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { beforeAll, expect, onTestFinished, test } from "vitest";
import { type Folder, makeFolder, openCity, readTables } from "./harness.ts";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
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

type Process = {
	readonly env: NodeJS.ProcessEnv;
	readonly game: (...args: string[]) => Promise<{ stdout: string }>;
	readonly end: (signal: NodeJS.Signals) => Promise<number | null>;
};

async function startProcess(folder: Folder): Promise<Process> {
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
	return {
		env,
		game: (...args) =>
			exec(
				process.execPath,
				[`${ROOT}dist/game.js`, ...args],
				{
					cwd: folder.dir,
					env,
				},
			),
		end: (signal) => {
			const ended = new Promise<number | null>((resolve) =>
				world.once("exit", resolve),
			);
			world.kill(signal);
			return ended;
		},
	};
}

const startSecond = (env: NodeJS.ProcessEnv) =>
	exec(process.execPath, ["server/src/main.ts"], { cwd: ROOT, env });

test("the dev process and dist/game.js, run from another folder, work together", async () => {
	const { env, game, end } = await startProcess(makeFolder());
	await game("item", "create", "pho");
	expect((await game("char", "eat", "pho")).stdout).toContain("used Phở");
	expect((await game("body")).stdout).toContain("digesting 40");
	await expect(startSecond(env)).rejects.toMatchObject({
		code: 1,
		stderr: expect.stringContaining("Port"),
	});
	expect(await end("SIGINT")).toBe(0);
	await expect(game("time")).rejects.toMatchObject({
		code: 1,
		stderr: expect.stringContaining("npm run dev"),
	});
});

test("another port, same save: the second process fails, the first plays on", async () => {
	const folder = makeFolder();
	const { env, game, end } = await startProcess(folder);
	const other = { ...env, PORT: String(await freePort()) };
	await expect(startSecond(other)).rejects.toMatchObject({
		code: 1,
		stderr: expect.stringContaining("already in use by another"),
	});
	await game("char", "walk");
	expect(readTables(folder.save).characters).toMatchObject([
		{ activity: "walk" },
	]);
	expect(await end("SIGINT")).toBe(0);
	expect(existsSync(`${folder.save}-wal`)).toBe(false);
});

test("kill -9 while running: opens again as last saved", async () => {
	const folder = makeFolder();
	const { game, end } = await startProcess(folder);
	await game("item", "create", "pho");
	await game("char", "eat", "pho");
	await game("char", "run");
	// Paused, so no beat saves between the reading and the kill.
	await game("world", "pause");
	const before = readTables(folder.save);
	await end("SIGKILL");
	expect(existsSync(`${folder.save}-wal`)).toBe(true);
	const city = await openCity(folder);
	expect(readTables(folder.save)).toEqual(before);
	expect((await city.game("body")).out).toMatch(
		/Na, running\n(?:.*\n){4}Độ no .*digesting/,
	);
});

test("git ignores the save and every file SQLite puts beside it", async () => {
	const names = ["", "-wal", "-shm", "-journal", "-lock"].map(
		(suffix) => `city.db${suffix}`,
	);
	const { stdout } = await exec("git", ["check-ignore", ...names], {
		cwd: ROOT,
	});
	expect(stdout.trim().split("\n")).toEqual(names);
});
