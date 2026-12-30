import { readFileSync, writeFileSync } from "node:fs";

// One selected character per port, like one branch per checkout in git.
type WriteResult = { kind: "ok" } | { kind: "error"; message: string };
type Selections = Readonly<Record<string, string>>;

export function readSelection(path: string, port: number): string | null {
	return readAll(path)[port] ?? null;
}

export function writeSelection(
	path: string,
	port: number,
	id: string,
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
		typeof data === "object" &&
		data !== null &&
		Object.values(data).every((id) => typeof id === "string")
	);
}
