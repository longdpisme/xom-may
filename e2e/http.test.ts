import { request } from "node:http";
import { text } from "node:stream/consumers";
import { expect, test } from "vitest";
import { openCity, readTables } from "./harness.ts";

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
	const before = readTables(city.folder.save);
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
	expect(readTables(city.folder.save)).toEqual(before);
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
	'{"kind":"bodies","chars":["1"]}',
	'{"kind":"act","char":null,"command":{"kind":"move","to":"fly"}}',
	'{"kind":"act","char":null,"command":{"kind":"set","stat":"satiety","points":"9"}}',
	'{"kind":"act","char":null,"command":{"kind":"bandage"}}',
	'{"kind":"act","char":null,"command":{"kind":"injure","part":"tail","bleed":5}}',
])("a malformed command %s is an error, the world goes on", async (body) => {
	const city = await openCity();
	const reply = await post(city.port, { body });
	expect(JSON.parse(reply.body).response.kind).toBe("error");
	expect((await city.game("time")).code).toBe(0);
});
