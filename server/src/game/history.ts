import { clockAt, type Rules, type World, type WorldEvent } from "@city/core";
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
	world: World,
	rules: Rules,
): { history: History; fresh: readonly EventView[] } {
	if (events.length === 0) {
		return { history, fresh: [] };
	}
	const fresh = events.map((event, index) => ({
		seq: history.last + index + 1,
		clock: clockAt(event.time, rules.settings.clock),
		event,
		subject: subjectName(event, world, rules),
		...movedNames(event, rules),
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

// The name of what the event is about. Core only knows codes.
function subjectName(
	{ body }: WorldEvent,
	{ characters }: World,
	rules: Rules,
): string | null {
	const personName = (id: number) =>
		characters.find((person) => person.id === id)?.name ?? null;
	switch (body.kind) {
		case "used":
		case "digested":
		case "item-created":
			return itemName(body.item, rules);
		case "empty":
		case "stat-set":
			return rules.stats[body.stat].name;
		case "did":
			return body.to === null ? null : personName(body.to);
		case "got":
			return personName(body.from);
		default:
			return null;
	}
}

function movedNames(
	{ body }: WorldEvent,
	rules: Rules,
): Pick<EventView, "item" | "into"> {
	switch (body.kind) {
		case "did":
			return {
				item: itemName(body.item, rules),
				into: itemName(body.into, rules),
			};
		case "got":
			return { item: itemName(body.item, rules), into: null };
		default:
			return { item: null, into: null };
	}
}

function itemName(code: string | null, { items }: Rules): string | null {
	return items.find((item) => item.code === code)?.name ?? null;
}
