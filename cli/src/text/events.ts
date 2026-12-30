import { type Activity, type EventBody, unreachable } from "@city/core";
import type { EventView } from "../protocol.ts";
import { dayTimeText, STAT_LABELS } from "./labels.ts";

export function eventLine(view: EventView): string {
	return `${dayTimeText(view.clock)} | ${view.event.name} | ${eventText(view.event.body, view.itemName)}`;
}

export function eventText(body: EventBody, itemName: string | null): string {
	switch (body.kind) {
		case "created":
			return "created";
		case "consumed":
			return `consumed ${itemName ?? body.item}, digesting ${effectText(body)}`;
		case "digested":
			return `finished digesting ${itemName ?? body.item}`;
		case "activity":
			return activityText(body.from, body.to);
		case "out-of-stamina":
			return "out of stamina, slowed to a walk";
		case "empty":
			return `${STAT_LABELS[body.stat].toLowerCase()} depleted`;
		case "stat-set":
			return `${STAT_LABELS[body.stat].toLowerCase()} set to ${body.points}`;
		case "reset":
			return "reset to initial state";
		default:
			return unreachable(body);
	}
}

function effectText(effect: { food: number; water: number }): string {
	const parts = [
		effect.food > 0 ? `${effect.food} food` : "",
		effect.water > 0 ? `${effect.water} water` : "",
	];
	return parts.filter((part) => part !== "").join(", ");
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
