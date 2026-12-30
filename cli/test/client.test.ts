import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, onTestFinished, test } from "vitest";
import { createSend } from "../src/client.ts";
import { runCli } from "./harness.ts";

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
