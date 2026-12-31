import type {
	Activity,
	CharacterCommand,
	Clock,
	CommandError,
	Condition,
	EffectView,
	Faint,
	Gauge,
	Injury,
	Interaction,
	Item,
	Life,
	NearPerson,
	Physique,
	Point,
	RatingView,
	Stat,
	ThingView,
	WorldEvent,
} from "@city/core";

export const DEFAULT_PORT = 4600;
export const COMMAND_PATH = "/command";
export const BAD_PORT_TEXT = "PORT must be an integer from 1 to 65535.";
const MAX_PORT = 65535;

// null: PORT is set but is not a port.
export function parsePort(text: string | undefined): number | null {
	if (text === undefined || text === "") {
		return DEFAULT_PORT;
	}
	const port = Number(text);
	return Number.isInteger(port) && port >= 1 && port <= MAX_PORT
		? port
		: null;
}

// null: the character created first. Only the CLI knows who is selected.
export type CharRef = number | null;

export type Request =
	| { kind: "time" }
	| { kind: "items" }
	| { kind: "stats" }
	| { kind: "characters" }
	| { kind: "bodies"; chars: readonly CharRef[] }
	| { kind: "recent-events"; chars: readonly number[] }
	| {
			kind: "events-after";
			after: number | null;
			chars: readonly number[];
	  }
	| { kind: "create"; name: string; height: number }
	| { kind: "act"; char: CharRef; command: CharacterCommand }
	| {
			kind: "interact";
			char: CharRef;
			interaction: Interaction;
	  }
	| { kind: "things"; char: CharRef }
	// item: its code.
	| { kind: "create-item"; char: CharRef; item: string }
	| { kind: "position"; char: CharRef }
	| { kind: "speed"; speed: number }
	| { kind: "pause" }
	| { kind: "resume" }
	| { kind: "wait"; seconds: number };

export type CharacterView = {
	readonly id: number;
	readonly name: string;
	readonly activity: Activity;
	readonly life: Life;
	readonly faint: Faint | null;
};

export type BodyView = CharacterView & {
	readonly physique: Physique;
	readonly conditions: readonly Condition[];
	// Centimeters.
	readonly height: number;
	// Kilograms.
	readonly weight: number;
	readonly fatPercent: number;
	readonly bmi: number;
	// Kilograms: now, and the most.
	readonly carried: number;
	readonly carryLimit: number;
	readonly ratings: readonly RatingView[];
	// Minute of the day.
	readonly sleepStart: number;
	readonly gauges: readonly Gauge[];
	readonly injuries: readonly Injury[];
};

export type ItemView = Item & { readonly effects: readonly EffectView[] };

export type EventView = {
	readonly seq: number;
	readonly clock: Clock;
	readonly event: WorldEvent;
	// Name of the item, stat or person it is about.
	readonly subject: string | null;
	// Names of what was moved or used on somebody, and where into.
	readonly item: string | null;
	readonly into: string | null;
};

export type ServerError =
	| CommandError
	| { kind: "bad-speed" }
	| { kind: "bad-wait" }
	| { kind: "already-paused" }
	| { kind: "not-paused" }
	| { kind: "bad-request" };

export type Response =
	| { kind: "error"; error: ServerError }
	| { kind: "time"; clock: Clock; tickRate: number }
	| { kind: "items"; items: readonly ItemView[] }
	| { kind: "stats"; stats: readonly Stat[] }
	| { kind: "characters"; characters: readonly CharacterView[] }
	| {
			kind: "bodies";
			clock: Clock;
			tickRate: number;
			bodies: readonly BodyView[];
	  }
	| {
			kind: "events";
			events: readonly EventView[];
			last: number;
			missed: number;
	  }
	| { kind: "created"; character: CharacterView }
	| {
			kind: "position";
			character: CharacterView;
			position: Point;
			people: readonly NearPerson[];
	  }
	| {
			kind: "things";
			character: CharacterView;
			// Kilograms.
			carried: number;
			carryLimit: number;
			held: readonly ThingView[];
			ground: readonly (ThingView & { distance: number })[];
	  }
	| {
			kind: "acted";
			character: CharacterView;
			events: readonly EventView[];
	  }
	| { kind: "speed"; speed: number }
	| { kind: "paused" }
	| { kind: "resumed" };

// A new session id means the world was restarted.
export type Envelope = {
	readonly session: string;
	readonly response: Response;
};
