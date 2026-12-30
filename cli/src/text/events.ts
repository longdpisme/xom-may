import { type Activity, type EventBody, unreachable } from "@city/core";
import type { EventView } from "../protocol.ts";
import { dayTimeText, STAT_LABELS } from "./labels.ts";

export function eventLine(view: EventView): string {
	return `${dayTimeText(view.clock)} | ${view.event.name} | ${eventText(view.event.body, view.itemName)}`;
}

export function eventText(body: EventBody, itemName: string | null): string {
	switch (body.kind) {
		case "created":
			return "được tạo";
		case "consumed":
			return `dùng ${itemName ?? body.item}, bắt đầu ngấm ${effectText(body)}`;
		case "digested":
			return `ngấm hết ${itemName ?? body.item}`;
		case "activity":
			return activityText(body.from, body.to);
		case "out-of-breath":
			return "hết hơi, chuyển sang đi bộ";
		case "empty":
			return `${STAT_LABELS[body.stat].toLowerCase()} chạm 0`;
		case "stat-set":
			return `đặt ${STAT_LABELS[body.stat].toLowerCase()} thành ${body.points}`;
		case "reset":
			return "làm lại từ đầu";
		default:
			return unreachable(body);
	}
}

function effectText(effect: { food: number; water: number }): string {
	const parts = [
		effect.food > 0 ? `${effect.food} no` : "",
		effect.water > 0 ? `${effect.water} khát` : "",
	];
	return parts.filter((part) => part !== "").join(", ");
}

function activityText(from: Activity, to: Activity): string {
	switch (to) {
		case "stand":
			return from === "sleep" ? "thức dậy, đứng yên" : "đứng lại";
		case "walk":
			return "chuyển sang đi bộ";
		case "run":
			return "chuyển sang chạy";
		case "sleep":
			return "đi ngủ";
		default:
			return unreachable(to);
	}
}
