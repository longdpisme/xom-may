import { type RequestOptions, request } from "node:http";
import { text } from "node:stream/consumers";
import { COMMAND_PATH, type Envelope, type Request } from "@city/protocol";

export type Reply =
	| { kind: "ok"; envelope: Envelope }
	| { kind: "unreachable" }
	| { kind: "timeout" }
	| { kind: "stopped" }
	| { kind: "not-a-world" };

export type Send = (request: Request, stop?: AbortSignal) => Promise<Reply>;

// timeout: makes the signal that ends a request nobody answers.
export function createSend(port: number, timeout: () => AbortSignal): Send {
	return (message, stop) =>
		post(port, JSON.stringify(message), timeout(), stop);
}

function post(
	port: number,
	body: string,
	timeout: AbortSignal,
	stop: AbortSignal | undefined,
): Promise<Reply> {
	const signal =
		stop === undefined ? timeout : AbortSignal.any([timeout, stop]);
	return new Promise((resolve) => {
		const onError = () => resolve(failure(timeout, stop));
		const options = { ...requestOptions(port, body), signal };
		const call = request(options, (response) => {
			text(response).then(
				(answer) => resolve(toReply(answer)),
				onError,
			);
		});
		call.on("error", onError);
		call.end(body);
	});
}

function requestOptions(port: number, body: string): RequestOptions {
	return {
		host: "127.0.0.1",
		port,
		path: COMMAND_PATH,
		method: "POST",
		agent: false,
		headers: {
			"content-type": "application/json",
			"content-length": Buffer.byteLength(body),
		},
	};
}

function failure(timeout: AbortSignal, stop: AbortSignal | undefined): Reply {
	if (stop?.aborted) {
		return { kind: "stopped" };
	}
	return { kind: timeout.aborted ? "timeout" : "unreachable" };
}

// Another program may hold the port, so its answer can be anything.
function toReply(answer: string): Reply {
	try {
		const data: unknown = JSON.parse(answer);
		return isEnvelope(data)
			? { kind: "ok", envelope: data }
			: { kind: "not-a-world" };
	} catch {
		return { kind: "not-a-world" };
	}
}

function isEnvelope(data: unknown): data is Envelope {
	return (
		typeof data === "object" &&
		data !== null &&
		"session" in data &&
		"response" in data
	);
}
