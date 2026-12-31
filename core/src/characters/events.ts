import type {
	Activity,
	BodyPart,
	Cause,
	NeedStat,
	Physique,
	Stat,
} from "../health/index.ts";

// What happened to one character.
export type EventBody =
	| { kind: "created" }
	| { kind: "consumed"; item: string; food: number; water: number }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "out-of-stamina"; to: "walk" | "stand" }
	| { kind: "too-weak" }
	| { kind: "injured"; part: BodyPart; bleed: number }
	| { kind: "bandaged"; part: BodyPart }
	| { kind: "healed"; part: BodyPart }
	| { kind: "fainted"; cause: Cause }
	| { kind: "aided" }
	| { kind: "came-to" }
	| { kind: "died"; cause: Cause }
	| { kind: "respawned" }
	| { kind: "physique"; to: Physique }
	| { kind: "sleep-window"; start: number }
	| { kind: "empty"; stat: NeedStat }
	| { kind: "stat-set"; stat: Stat; points: number }
	| { kind: "reset" };
