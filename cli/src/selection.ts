import { readFileSync, writeFileSync } from "node:fs";
import { isRecord } from "@city/core";

// One selected character per port, like one branch per checkout in git.
type WriteResult = { kind: "ok" } | { kind: "error"; message: string };
type Selections = Readonly<Record<string, number>>;

export function readSelection(path: string, port: number): number | null {
	return readAll(path)[port] ?? null;
}

export function writeSelection(
	path: string,
	port: number,
	id: number,
): WriteResult {
	const next: Selections = { ...readAll(path), [port]: id };
	try {
		writeFileSync(path, `${JSON.stringify(next)}\n`);
		return { kind: "ok" };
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

// A missing or broken file only means nobody is selected yet.
function readAll(path: string): Selections {
	try {
		const data: unknown = JSON.parse(readFileSync(path, "utf8"));
		return isSelections(data) ? data : {};
	} catch {
		return {};
	}
}

function isSelections(data: unknown): data is Selections {
	return (
		isRecord(data) &&
		Object.values(data).every((id) => Number.isInteger(id))
	);
}
