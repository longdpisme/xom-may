import type {
	Activity,
	BodyPart,
	Cause,
	EffectCode,
	Effects,
	Physique,
	StatCode,
} from "../health/index.ts";

// What happened to one character.
export type EventBody =
	| { kind: "created" }
	| { kind: "used"; item: string; effects: Effects }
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
	| { kind: "empty"; stat: EffectCode }
	| { kind: "stat-set"; stat: StatCode; points: number }
	| { kind: "reset" };
