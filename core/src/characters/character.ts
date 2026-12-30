import type { Activity, Body, Life } from "../health/index.ts";

export type Character = {
	// 1, 2, 3... in the order of creation. Never changes.
	readonly id: number;
	readonly name: string;
	readonly activity: Activity;
	readonly life: Life;
	readonly body: Body;
};
