import {
	matches,
	type Thing,
	type ThingRef,
	type Things,
} from "../things/index.ts";
import { fail, type InteractContext, type Outcome } from "./outcome.ts";

// The first of these with the name.
export function pick(
	from: Things,
	ref: ThingRef,
	{ items }: InteractContext,
): Outcome<{ readonly thing: Thing }> {
	const { code, id } = ref;
	if (!items.some((item) => item.code === code)) {
		return fail({ kind: "unknown-item", code });
	}
	const thing = from.find((entry) => matches(entry, ref));
	return thing === undefined
		? fail({
				kind: "out-of-reach",
				item: id === null ? code : `${code}:${id}`,
			})
		: { kind: "ok", thing };
}
