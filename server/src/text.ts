import { type ConfigError, type ConfigRule, unreachable } from "@city/core";

export function configErrorText({ where, rule }: ConfigError): string {
	return `mục ${where === "" ? "gốc" : where} sai, ${ruleText(rule)}`;
}

function ruleText(rule: ConfigRule): string {
	switch (rule.kind) {
		case "integer":
			return `cần số nguyên từ ${rule.min} đến ${rule.max}`;
		case "one-of":
			return `chỉ nhận ${rule.values.join(", ")}`;
		case "time-of-day":
			return 'cần giờ như "06:00", từ 00:00 đến 23:59';
		case "day-before-night":
			return "giờ bắt đầu ban ngày phải trước giờ bắt đầu ban đêm";
		case "character-name":
			return "cần tên 2 đến 16 ký tự, chỉ gồm chữ, số và dấu cách đơn ở giữa";
		case "text":
			return "cần chữ, không để trống";
		case "item-code":
			return "cần mã gồm chữ thường không dấu, số và gạch nối";
		case "duplicate-code":
			return "mã này đã có món khác dùng";
		case "no-effect":
			return "food và water cùng là 0, cần ít nhất một số lớn hơn 0";
		case "table":
			return "cần một nhóm các mục";
		case "list":
			return "cần danh sách món, mỗi món một khối [[items]]";
		case "unknown-key":
			return "không có mục nào tên như vậy";
		default:
			return unreachable(rule);
	}
}
