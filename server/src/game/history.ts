import {
	clockAt,
	placeOf,
	type Rules,
	type World,
	type WorldEvent,
} from "@city/core";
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
		case "digested": {
			const { items } = rules;
			const item = items.find(
				({ code }) => code === body.item,
			);
			return item?.name ?? null;
		}
		case "empty":
		case "stat-set":
			return rules.stats[body.stat].name;
		case "entered":
			return placeOf(rules.space, body.place)?.name ?? null;
		case "hit":
		case "helped":
			return personName(body.target);
		case "hit-by":
			return personName(body.attacker);
		default:
			return null;
	}
}
