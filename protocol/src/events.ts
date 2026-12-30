import { type Activity, type EventBody, unreachable } from "@city/core";
import {
	CAUSE_LABELS,
	dayTimeText,
	PART_LABELS,
	sleepWindowText,
	statName,
} from "./labels.ts";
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
			return body.to === "walk"
				? "out of stamina, slowed to a walk"
				: "out of stamina, stopped training";
		case "too-weak":
			return "too weak, slowed to a walk";
		case "injured":
			return `${PART_LABELS[body.part]} injured, bleeding ${body.bleed}/min`;
		case "bandaged":
			return `${PART_LABELS[body.part]} bandaged`;
		case "healed":
			return `${PART_LABELS[body.part]} healed`;
		case "fainted":
			return `fell unconscious from ${CAUSE_LABELS[body.cause]}`;
		case "aided":
			return "received first aid";
		case "came-to":
			return "regained consciousness";
		case "died":
			return `died from ${CAUSE_LABELS[body.cause]}`;
		case "respawned":
			return "respawned at the hospital";
		case "physique":
			return `physique changed to ${body.to}`;
		case "sleep-window":
			return `sleep window moved to ${sleepWindowText(body.start)}`;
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
			return stopText(from);
		case "walk":
			return "started walking";
		case "run":
			return "started running";
		case "sleep":
			return "fell asleep";
		case "train":
			return "started training";
		default:
			return unreachable(to);
	}
}

function stopText(from: Activity): string {
	switch (from) {
		case "sleep":
			return "woke up";
		case "train":
			return "stopped training";
		case "stand":
		case "walk":
		case "run":
			return "stopped moving";
		default:
			return unreachable(from);
	}
}
