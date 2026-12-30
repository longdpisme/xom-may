import type { Activity, Body } from "../health/index.ts";

export type Character = {
	readonly id: string;
	readonly name: string;
	readonly activity: Activity;
	readonly body: Body;
};
