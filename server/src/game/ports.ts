import type { World } from "@city/core";
import type { EventView } from "@city/protocol";

export type Outcome<T> =
	{ kind: "ok"; value: T } | { kind: "error"; message: string };

// What the game needs from storage. It never knows if that is a file
// or a database.
export type WorldStore = {
	readonly load: () => Outcome<World>;
	readonly save: (world: World) => Outcome<null>;
};

export type EventLog = {
	readonly append: (
		events: readonly EventView[],
		at: Date,
	) => Outcome<null>;
};
