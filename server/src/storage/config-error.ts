import { type ConfigError, type ConfigRule, unreachable } from "@city/core";

export function configErrorText({ where, rule }: ConfigError): string {
	return `invalid ${where === "" ? "root" : where}: ${ruleText(rule)}`;
}

export function ruleText(rule: ConfigRule): string {
	switch (rule.kind) {
		case "integer":
			return `must be an integer from ${rule.min} to ${rule.max}`;
		case "decimal":
			return `must be a number from ${rule.min} to ${rule.max}, with at most 2 decimals`;
		case "one-of":
			return `must be one of ${rule.values.join(", ")}`;
		case "time-of-day":
			return 'must be a time like "06:00", from 00:00 to 23:59';
		case "day-before-night":
			return "day must start before night";
		case "character-name":
			return "must be a name of 2 to 16 characters: letters, digits and single spaces between words";
		case "text":
			return "must be non-empty text";
		case "code":
			return "must be a code of lowercase ASCII letters, digits and underscores";
		case "short-text":
			return `must be text of 1 to ${rule.max} characters`;
		case "missing-rows":
			return `has no line for ${rule.rows.join(", ")}`;
		case "duplicate-code":
			return "code is already used by an earlier line";
		case "one-role":
			return `must have exactly one place with role ${rule.role}`;
		case "one-way-door":
			return "no door leads back, add a line for the other side";
		case "no-effect":
			return "item has no effect, add its code to item_effects.csv";
		case "not-zero":
			return "must not be 0";
		case "no-items":
			return "has no items";
		case "no-ability":
			return "item has no ability, add its code to consumables.csv";
		case "unknown-item":
			return `no item with this code in ${rule.table}.csv`;
		case "table":
			return "must be a table";
		case "unknown-key":
			return "unknown key";
		default:
			return unreachable(rule);
	}
}
