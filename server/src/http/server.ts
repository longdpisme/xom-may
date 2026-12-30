import {
	createServer,
	type IncomingMessage,
	type Server,
	type ServerResponse,
} from "node:http";
import { unreachable } from "@city/core";
import { COMMAND_PATH } from "@city/protocol";

const MAX_BODY_BYTES = 16 * 1024;
const HOST = "127.0.0.1";

export type ListenResult =
	{ kind: "ok"; server: Server; port: number } | { kind: "busy" };
type BodyResult =
	| { kind: "ok"; text: string }
	| { kind: "too-large" }
	| { kind: "aborted" };

export async function listen(port: number): Promise<ListenResult> {
	const server = createServer();
	return new Promise((resolve, reject) => {
		server.once("error", (error: NodeJS.ErrnoException) => {
			if (error.code === "EADDRINUSE") {
				resolve({ kind: "busy" });
			} else {
				reject(error);
			}
		});
		server.listen(port, HOST, () => {
			const address = server.address();
			const actual =
				typeof address === "object" && address !== null
					? address.port
					: port;
			resolve({ kind: "ok", server, port: actual });
		});
	});
}

export function serve(
	server: Server,
	port: number,
	answer: (text: string) => string,
): void {
	server.on("request", async (request, response) => {
		const status = checkHeaders(request, port);
		if (status !== null) {
			reject(request, response, status);
			return;
		}
		const body = await readBody(request);
		switch (body.kind) {
			case "aborted":
				return;
			case "too-large":
				reject(request, response, 413);
				return;
			case "ok":
				response.writeHead(200, {
					"content-type": "application/json",
				});
				response.end(answer(body.text));
				return;
			default:
				unreachable(body);
		}
	});
}

export async function close(server: Server): Promise<void> {
	return new Promise((resolve) => {
		server.close(() => resolve());
		server.closeAllConnections();
	});
}

// Host and content type block other web pages open on this machine
// from sending commands.
function checkHeaders(request: IncomingMessage, port: number): number | null {
	const { host, "content-type": contentType } = request.headers;
	if (host !== `${HOST}:${port}` && host !== `localhost:${port}`) {
		return 403;
	}
	if (request.url !== COMMAND_PATH) {
		return 404;
	}
	if (request.method !== "POST") {
		return 405;
	}
	return contentType?.split(";")[0]?.trim() === "application/json"
		? null
		: 415;
}

async function readBody(request: IncomingMessage): Promise<BodyResult> {
	if (Number(request.headers["content-length"] ?? 0) > MAX_BODY_BYTES) {
		return { kind: "too-large" };
	}
	return new Promise((resolve) => {
		const chunks: Buffer[] = [];
		let size = 0;
		request.on("data", (chunk: Buffer) => {
			size += chunk.length;
			if (size > MAX_BODY_BYTES) {
				request.pause();
				resolve({ kind: "too-large" });
				return;
			}
			chunks.push(chunk);
		});
		request.on("end", () =>
			resolve({
				kind: "ok",
				text: Buffer.concat(chunks).toString(),
			}),
		);
		request.on("error", () => resolve({ kind: "aborted" }));
		request.on("close", () => resolve({ kind: "aborted" }));
	});
}

function reject(
	request: IncomingMessage,
	response: ServerResponse,
	status: number,
): void {
	response.writeHead(status, { connection: "close" });
	response.end(() => request.destroy());
}
