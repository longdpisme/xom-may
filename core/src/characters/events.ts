import type {
	Activity,
	Ailment,
	BodyPart,
	Cause,
	EffectView,
	NeedCode,
	Physique,
	StatCode,
} from "../health/index.ts";
import type { Point } from "../space/index.ts";

// What happened to one character.
export type EventBody =
	| { kind: "created" }
	| { kind: "used"; item: string; effects: readonly EffectView[] }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "heading"; to: Point }
	| { kind: "arrived"; at: Point }
	| { kind: "entered"; place: string }
	| { kind: "hit"; target: number }
	| { kind: "hit-by"; attacker: number }
	| { kind: "helped"; target: number }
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
	| { kind: "ailment"; ailment: Ailment; isOver: boolean }
	| { kind: "sleep-window"; start: number }
	| { kind: "empty"; stat: NeedCode }
	| { kind: "stat-set"; stat: StatCode; points: number }
	| { kind: "reset" };
