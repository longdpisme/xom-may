export function unreachable(value: never): never {
	throw new Error(`unhandled case: ${JSON.stringify(value)}`);
}
