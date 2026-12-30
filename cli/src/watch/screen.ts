// What a watch command needs from the outside. Tests pass a fake one.
export type Screen = {
	readonly write: (text: string) => void;
	readonly columns: () => number;
	readonly rows: () => number;
	readonly live: boolean; // false when output goes to a file or a pipe
	readonly now: () => number;
	// Ends early on stop or when the window changes size.
	readonly wait: (ms: number) => Promise<void>;
	readonly stop: AbortSignal;
};

const HIDE_CURSOR = "\x1b[?25l";
const SHOW_CURSOR = "\x1b[?25h";
const CLEAR_LINE = "\x1b[2K";
const CLEAR_BELOW = "\x1b[J";

export type Painter = {
	readonly draw: (lines: readonly string[]) => void;
	readonly close: () => void;
};

export function createPainter({ write }: Screen): Painter {
	let height = 0;
	let hidden = false;
	return {
		draw: (lines) => {
			const start = hidden
				? `\x1b[${height}A\r`
				: HIDE_CURSOR;
			write(
				start +
					lines
						.map(
							(line) =>
								`${CLEAR_LINE}${line}\n`,
						)
						.join("") +
					CLEAR_BELOW,
			);
			hidden = true;
			height = lines.length;
		},
		close: () => {
			if (hidden) {
				write(SHOW_CURSOR);
				hidden = false;
			}
		},
	};
}
