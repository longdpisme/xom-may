import { readFileSync } from "node:fs";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { text } from "node:stream/consumers";
import { expect, onTestFinished, test } from "vitest";
import { createSend } from "../../cli/src/client.ts";
import { openCity, runCli } from "./harness.ts";

type Raw = {
	path?: string;
	method?: string;
	headers?: Record<string, string>;
	body?: string;
};

function post(
	port: number,
	{ path = "/command", method = "POST", headers = {}, body = "" }: Raw,
) {
	return new Promise<{ status: number; body: string }>(
		(resolve, reject) => {
			const call = request(
				{
					host: "127.0.0.1",
					port,
					path,
					method,
					agent: false,
					headers: {
						"content-type":
							"application/json",
						...headers,
					},
				},
				(response) => {
					const status = response.statusCode ?? 0;
					text(response).then(
						(answer) =>
							resolve({
								status,
								body: answer,
							}),
						reject,
					);
				},
			);
			call.on("error", reject);
			call.end(body);
		},
	);
}

const WALK = JSON.stringify({
	kind: "act",
	char: null,
	command: { kind: "move", to: "walk" },
});

test("requests from elsewhere, of another type or too large are refused", async () => {
	const city = await openCity();
	const before = readFileSync(city.folder.save, "utf8");
	const large = WALK + " ".repeat(17 * 1024);
	const refused: readonly (readonly [Raw, number])[] = [
		[{ body: WALK, headers: { host: "evil.example" } }, 403],
		[
			{
				body: WALK,
				headers: { host: `evil.example:${city.port}` },
			},
			403,
		],
		[
			{
				body: WALK,
				headers: { "content-type": "text/plain" },
			},
			415,
		],
		[{ body: large }, 413],
		[
			{
				body: large,
				headers: { "transfer-encoding": "chunked" },
			},
			413,
		],
		[{ body: WALK, path: "/" }, 404],
		[{ method: "GET" }, 405],
	];
	for (const [raw, status] of refused) {
		expect((await post(city.port, raw)).status).toBe(status);
	}
	expect(readFileSync(city.folder.save, "utf8")).toBe(before);
	const host = { host: `localhost:${city.port}` };
	expect(
		(await post(city.port, { body: WALK, headers: host })).status,
	).toBe(200);
	expect((await city.game("char", "list")).out).toContain("walking");
});

test.each([
	"",
	"{",
	"[]",
	'{"kind":"toString"}',
	'{"kind":"wait"}',
	'{"kind":"wait","seconds":1.5}',
	'{"kind":"bodies","chars":[1]}',
	'{"kind":"act","char":null,"command":{"kind":"move","to":"fly"}}',
	'{"kind":"act","char":null,"command":{"kind":"set","stat":"food","points":"9"}}',
])("a malformed command %s is an error, the world goes on", async (body) => {
	const city = await openCity();
	const reply = await post(city.port, { body });
	expect(JSON.parse(reply.body).response.kind).toBe("error");
	expect((await city.game("time")).code).toBe(0);
});

async function openStranger(
	answer: string | null,
	onRequest: () => void = () => {},
): Promise<number> {
	const server = createServer((_, response) => {
		onRequest();
		if (answer !== null) {
			response.end(answer);
		}
	});
	await new Promise<void>((resolve) =>
		server.listen(0, "127.0.0.1", resolve),
	);
	onTestFinished(() => {
		server.closeAllConnections();
		server.close();
	});
	return (server.address() as AddressInfo).port;
}

test("a server that never answers: the CLI gives up with exit code 1", async () => {
	const timeout = new AbortController();
	const port = await openStranger(null, () => timeout.abort());
	const send = createSend(port, () => timeout.signal);
	const result = await runCli(["time"], port, "/nowhere", () => {}, {
		send,
	});
	expect(result).toMatchObject({
		code: 1,
		err: "The world did not respond.\n",
	});
});

test("another program on the port is not mistaken for a world", async () => {
	const port = await openStranger("<html>");
	const result = await runCli(["time"], port, "/nowhere", () => {});
	expect([result.code, result.err]).toEqual([
		1,
		expect.stringContaining("another program"),
	]);
});
