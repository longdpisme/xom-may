import type { CharacterCommand, Interaction } from "@city/core";

// chars: ids typed with --char.
// Empty means the selected character, or everyone for events.
export type Topic =
	| { kind: "time" }
	| { kind: "body"; chars: readonly number[] }
	| { kind: "event"; chars: readonly number[] };

// compact: like screen, without charts.
export type Style = "screen" | "compact" | "lines";

export type Action =
	| { kind: "help"; group: Group | null }
	| { kind: "show"; topic: Topic }
	| { kind: "watch"; topic: Topic; style: Style }
	| { kind: "create"; name: string; height: number }
	| { kind: "list-characters" }
	| { kind: "switch"; id: number }
	| { kind: "act"; char: number | null; command: CharacterCommand }
	| {
			kind: "interact";
			char: number | null;
			interaction: Interaction;
	  }
	| { kind: "position"; char: number | null }
	| { kind: "things"; char: number | null }
	| { kind: "create-item"; char: number | null; item: string }
	| { kind: "list-injuries"; char: number | null }
	| { kind: "list-items" }
	| { kind: "list-stats" }
	| { kind: "speed"; speed: number }
	| { kind: "pause" }
	| { kind: "resume" }
	| { kind: "wait"; seconds: number };

export type Group =
	"time" | "char" | "body" | "stat" | "item" | "event" | "world";

export type ParseError =
	| { kind: "unknown-command"; words: string }
	| { kind: "unknown-option"; option: string }
	| { kind: "option-not-allowed"; option: string }
	| { kind: "missing-option-value"; option: string; needs: string }
	| { kind: "option-without-watch"; option: string }
	| { kind: "log-with-compact" }
	| { kind: "one-character-only" }
	| {
			kind: "missing";
			what:
				| "name"
				| "id"
				| "item"
				| "stat"
				| "points"
				| "injury"
				| "part"
				| "bleed"
				| "speed"
				| "duration"
				| "interaction"
				| "y";
	  }
	| { kind: "too-many-words"; word: string }
	| { kind: "bad-stat"; text: string }
	| { kind: "bad-part"; text: string }
	| { kind: "bad-number"; text: string }
	| { kind: "bad-item"; text: string }
	| { kind: "bad-cell"; text: string }
	| { kind: "bad-turn"; text: string }
	| { kind: "bad-length"; text: string }
	| { kind: "bad-duration"; text: string };
