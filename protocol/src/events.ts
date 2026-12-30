import { type Activity, type EventBody, unreachable } from "@city/core";
import { dayTimeText, statName } from "./labels.ts";
import type { EventView } from "./messages.ts";
import { padName } from "./width.ts";

export function eventLine(view: EventView): string {
	const { body, name } = view.event;
	const text = eventText(body, view.itemName);
	return `${dayTimeText(view.clock)} | ${padName(name)} | ${text}`;
}

export function eventText(body: EventBody, itemName: string | null): string {
	switch (body.kind) {
		case "created":
			return "created";
		case "consumed":
			return consumedText(itemName ?? body.item, body);
		case "digested":
			return `finished digesting ${itemName ?? body.item}`;
		case "activity":
			return activityText(body.from, body.to);
		case "out-of-stamina":
			return "out of stamina, slowed to a walk";
		case "empty":
			return `${statName(body.stat)} depleted`;
		case "stat-set":
			return `${statName(body.stat)} set to ${body.points}`;
		case "reset":
			return "reset to initial state";
		default:
			return unreachable(body);
	}
}

type Effect = { readonly food: number; readonly water: number };

function consumedText(item: string, effect: Effect): string {
	const parts = [
		effect.food > 0 ? `${effect.food} food` : "",
		effect.water > 0 ? `${effect.water} water` : "",
	];
	const effects = parts.filter((part) => part !== "").join(", ");
	return `consumed ${item}, digesting ${effects}`;
}

function activityText(from: Activity, to: Activity): string {
	switch (to) {
		case "stand":
			return from === "sleep" ? "woke up" : "stopped moving";
		case "walk":
			return "started walking";
		case "run":
			return "started running";
		case "sleep":
			return "fell asleep";
		default:
			return unreachable(to);
	}
}
