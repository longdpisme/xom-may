# Writing rules

## Language

- Specs, README, issues and pull requests: Vietnamese.
- Text players see: Vietnamese.
- Text in the terminal, CLI and server logs: English. One word per concept, from the table in the feature's spec.
- Data in `data/`: `code` in English snake_case, `name` in Vietnamese. The terminal shows names as they are.
- Column names and settings keys carry no unit: `range`, not `range_m`. Units are metric (kg, m, °C, minutes) and stand in [README.md](../../README.md).
- Code comments: English.
- Always English: names in code, CLI commands, file names, Markdown headers in `.specs/`.

## Style

- Specs, rules, pull requests and AI prompts in caveman style: drop filler, one idea per sentence.
- Keep every condition, number and exception. A spec without them gives wrong output.
- Three or more items: use a list.
- No emoji.

## Markdown

- One `#` header per file. Never skip a header level.
- Blanks to fill in: `[...]`. In sample paths inside backticks: `<...>`, like `.specs/<feat>.md`.
- Tasks and acceptance criteria: `- [ ]` checklists.
- Link every file or folder you mention that exists. Text by target:
  - File: name with extension, `[reminder.md](reminder.md)`, not `[the reminder spec](reminder.md)`. Two files share a name: put the folder in front.
  - Section of another file: `[reminder.md#solution](reminder.md#solution)`.
  - Section of the same file: its name, `[Solution](#solution)`.
  - Phases in a PR description: see [AGENTS.md#pull-requests](../../AGENTS.md#pull-requests).
- Backticks: files that do not exist, sample paths, commands, names in code.
- Every code block names its language.
- Flows, states, data models: `mermaid` code blocks, not ASCII art. Folder trees: `text`.
