import type {
	Activity,
	BodyPart,
	Cause,
	NeedStat,
	Physique,
	StatCode,
} from "../health/index.ts";

// What happened to one character.
export type EventBody =
	| { kind: "created" }
	| { kind: "used"; item: string; food: number; water: number }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "out-of-stamina"; to: "walk" | "stand" }
	| { kind: "too-weak" }
	| { kind: "too-tired" }
	| { kind: "injured"; part: BodyPart; bleed: number }
	| { kind: "bandaged"; part: BodyPart }
	| { kind: "healed"; part: BodyPart }
	| { kind: "fainted"; cause: Cause }
	| { kind: "reviving" }
	| { kind: "came-to" }
	| { kind: "died"; cause: Cause }
	| { kind: "respawned" }
	| { kind: "physique"; to: Physique }
	| { kind: "sleep-window"; start: number }
	| { kind: "empty"; stat: NeedStat }
	| { kind: "stat-set"; stat: StatCode; points: number }
	| { kind: "reset" };
