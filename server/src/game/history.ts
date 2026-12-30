import { clockAt, type Item, type Settings, type WorldEvent } from "@city/core";
import type { EventView } from "@city/protocol";

const CAPACITY = 1000;

export type History = {
	readonly last: number;
	readonly events: readonly EventView[];
};

export function emptyHistory(): History {
	return { last: 0, events: [] };
}

export function record(
	history: History,
	events: readonly WorldEvent[],
	settings: Settings,
	items: readonly Item[],
): { history: History; fresh: readonly EventView[] } {
	if (events.length === 0) {
		return { history, fresh: [] };
	}
	const fresh = events.map((event, index) => ({
		seq: history.last + index + 1,
		clock: clockAt(event.time, settings.clock),
		event,
		itemName: itemName(event, items),
	}));
	return {
		history: {
			last: history.last + events.length,
			events: [...history.events, ...fresh].slice(-CAPACITY),
		},
		fresh,
	};
}

export function missedSince(history: History, after: number): number {
	const oldest = history.last - history.events.length + 1;
	return Math.max(0, oldest - 1 - after);
}

function itemName({ body }: WorldEvent, items: readonly Item[]): string | null {
	if (body.kind !== "consumed" && body.kind !== "digested") {
		return null;
	}
	return items.find((item) => item.code === body.item)?.name ?? null;
}
