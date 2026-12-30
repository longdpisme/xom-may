import type { Activity, Body, Life } from "../health/index.ts";

export type Character = {
	readonly id: string;
	readonly name: string;
	readonly activity: Activity;
	readonly life: Life;
	readonly body: Body;
};
