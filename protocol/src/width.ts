import { MAX_NAME_LENGTH } from "@city/core";

const WIDE_CHARACTER =
	/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/;

// Terminal columns, not letters: Chinese and Korean letters take two.
export function displayWidth(text: string): number {
	return [...text].reduce(
		(sum, char) => sum + (WIDE_CHARACTER.test(char) ? 2 : 1),
		0,
	);
}

// Fixed, not the longest name so far: lines are printed one by one.
export function padName(name: string): string {
	const missing = MAX_NAME_LENGTH - displayWidth(name);
	return name + " ".repeat(Math.max(0, missing));
}
