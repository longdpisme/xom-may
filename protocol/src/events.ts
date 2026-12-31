import {
	type Activity,
	type EffectView,
	type EventBody,
	type InteractionCode,
	unreachable,
} from "@city/core";
import {
	CAUSE_LABELS,
	dayTimeText,
	PART_LABELS,
	pointText,
	sleepWindowText,
} from "./labels.ts";
import type { EventView } from "./messages.ts";
import { padName } from "./width.ts";

// Before the name of the other one.
const DID_LABELS: Readonly<Record<InteractionCode, string>> = {
	use: "used an item on",
	touch: "touched",
	push: "pushed",
	hit: "hit",
	revive: "started reviving",
};
const GOT_LABELS: Readonly<Record<InteractionCode, string>> = {
	use: "got an item from",
	touch: "touched by",
	push: "pushed by",
	hit: "hit by",
	revive: "helped by",
};

export function eventLine(view: EventView): string {
	const { body, name } = view.event;
	const text = eventText(body, view.subject);
	return `${dayTimeText(view.clock)} | ${padName(name)} | ${text}`;
}

export function eventText(body: EventBody, subject: string | null): string {
	switch (body.kind) {
		case "created":
			return "created";
		case "used":
			return `used ${subject ?? body.item}, digesting ${effectsText(body.effects)}`;
		case "digested":
			return `finished digesting ${subject ?? body.item}`;
		case "activity":
			return activityText(body.from, body.to);
		case "heading":
			return `heading to ${pointText(body.to)}`;
		case "arrived":
			return `arrived at ${pointText(body.at)}`;
		case "did":
			return `${DID_LABELS[body.interaction]} ${subject ?? body.to}`;
		case "got":
			return `${GOT_LABELS[body.interaction]} ${subject ?? body.from}`;
		case "out-of-stamina":
			return body.to === "walk"
				? "out of stamina, slowed to a walk"
				: "out of stamina, stopped training";
		case "too-weak":
			return "too weak, slowed to a walk";
		case "too-tired":
			return "too tired, slowed to a walk";
		case "injured":
			return `${PART_LABELS[body.part]} injured, bleeding ${body.bleed}/min`;
		case "bandaged":
			return `${PART_LABELS[body.part]} bandaged`;
		case "healed":
			return `${PART_LABELS[body.part]} healed`;
		case "fainted":
			return `fell unconscious from ${CAUSE_LABELS[body.cause]}`;
		case "reviving":
			return "being revived";
		case "came-to":
			return "regained consciousness";
		case "died":
			return `died from ${CAUSE_LABELS[body.cause]}`;
		case "respawned":
			return "respawned at the hospital";
		case "physique":
			return `physique changed to ${body.to}`;
		case "ailment":
			return `${body.isOver ? "no longer" : "now"} ${body.ailment}`;
		case "sleep-window":
			return `sleep window moved to ${sleepWindowText(body.start)}`;
		case "empty":
			return `${(subject ?? body.stat).toLowerCase()} depleted`;
		case "stat-set":
			return `${(subject ?? body.stat).toLowerCase()} set to ${body.points}`;
		case "reset":
			return "reset to initial state";
		default:
			return unreachable(body);
	}
}

export function effectsText(effects: readonly EffectView[]): string {
	return effects.map(effectText).join(", ");
}

function effectText({ name, unit, mode, amount }: EffectView): string {
	const value = `${amount > 0 ? "+" : ""}${amount}`;
	const stat = name.toLowerCase();
	switch (mode) {
		case "add":
			return `${value}${unit} ${stat}`;
		case "shift":
			return `${value}${unit} ${stat} meanwhile`;
		case "boost":
			return `${value}% ${stat} gain`;
		default:
			return unreachable(mode);
	}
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
