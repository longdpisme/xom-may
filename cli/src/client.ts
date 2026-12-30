import { request } from "node:http";
import { COMMAND_PATH, type Envelope, type Request } from "./protocol.ts";

export type Reply =
	| { kind: "ok"; envelope: Envelope }
	| { kind: "unreachable" }
	| { kind: "timeout" }
	| { kind: "stopped" }
	| { kind: "not-a-world" };

export type Send = (request: Request, stop?: AbortSignal) => Promise<Reply>;

// timeout: makes the signal that ends a request nobody answers.
export function createSend(port: number, timeout: () => AbortSignal): Send {
	return (message, stop) => post(port, JSON.stringify(message), timeout(), stop);
}

function post(
	port: number,
	body: string,
	timeout: AbortSignal,
	stop: AbortSignal | undefined,
): Promise<Reply> {
	const signal = stop === undefined ? timeout : AbortSignal.any([timeout, stop]);
	return new Promise((resolve) => {
		const onError = () => {
			if (stop?.aborted) {
				resolve({ kind: "stopped" });
			} else {
				resolve({ kind: timeout.aborted ? "timeout" : "unreachable" });
			}
		};
		const call = request(
			{
				host: "127.0.0.1",
				port,
				path: COMMAND_PATH,
				method: "POST",
				agent: false,
				signal,
				headers: {
					"content-type": "application/json",
					"content-length": Buffer.byteLength(body),
				},
			},
			(response) => {
				const chunks: Buffer[] = [];
				response.on("data", (chunk: Buffer) => chunks.push(chunk));
				response.on("error", onError);
				response.on("end", () =>
					resolve(toReply(Buffer.concat(chunks).toString())),
				);
			},
		);
		call.on("error", onError);
		call.end(body);
	});
}

// Another program may hold the port, so its answer can be anything.
function toReply(text: string): Reply {
	try {
		const data: unknown = JSON.parse(text);
		return isEnvelope(data) ? { kind: "ok", envelope: data } : { kind: "not-a-world" };
	} catch {
		return { kind: "not-a-world" };
	}
}

function isEnvelope(data: unknown): data is Envelope {
	return typeof data === "object" && data !== null && "session" in data && "response" in data;
}
