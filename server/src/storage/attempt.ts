import type { Outcome } from "../game/index.ts";

export function attempt<T>(work: () => T): Outcome<T> {
	try {
		return { kind: "ok", value: work() };
	} catch (error) {
		return {
			kind: "error",
			message:
				error instanceof Error
					? error.message
					: String(error),
		};
	}
}
