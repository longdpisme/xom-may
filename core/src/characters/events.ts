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
import type { InteractionCode } from "../interactions/index.ts";
import type { Point } from "../space/index.ts";
import type { Character } from "./character.ts";

// A changed character, and what to tell about it.
export type Done = {
	readonly character: Character;
	readonly events: readonly EventBody[];
};

// What happened to one character.
export type EventBody =
	| { kind: "created" }
	| { kind: "used"; item: string; effects: readonly EffectView[] }
	| { kind: "digested"; item: string }
	| { kind: "activity"; from: Activity; to: Activity }
	| { kind: "heading"; to: Point }
	| { kind: "arrived"; at: Point }
	| { kind: "did"; interaction: InteractionCode; to: number }
	| { kind: "got"; interaction: InteractionCode; from: number }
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
