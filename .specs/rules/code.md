# Code rules

Only for projects with code. Rules for all: [output.md](output.md).

## Style

- Linux kernel style where the formatter allows it: tabs 8 wide, lines at most 80 columns, short functions, few levels. Names and braces follow the language.
- Longer than 80 columns is fine only for a string or a regex: never split one, so `grep` finds it.
- Keys in TOML files: `snake_case`.
- Indent: tabs, 8 wide. Python and Rust: 4 spaces. YAML, JSON, Markdown: 2. Same settings in the formatter.
- A function does one thing, about 50 lines at most. A flat `switch` with many simple cases may be longer.
- At most 3 levels of nesting. Return early or split.
- A name says what the thing is or does. Short names like `i`: small local scopes only. No `data2`, `tmp`, `handleStuff`.
- Comments say why, never how. How needs explaining? Rewrite the code.
- Comments in caveman style: drop filler, keep the reason or the trap.
  - Do: `// proxy drops idle at 60s, ping every 30s`
  - Don't: `// This code is responsible for sending a ping message to keep the connection alive`
- State is a union with a `kind`, every branch handled. No piles of flags.
- Logic is pure functions. A class only holds a resource, like a connection or a timer.
- An interface needs two implementations. Exception: a port, the type by which the game asks for storage or network.
- Code is split by domain, one folder each. A folder reaches another only through its `index.ts`.
- No dead code, commented-out code or merge conflict markers.

## Tests

- Test of one package: in its `test/` folder. Test across packages: in `e2e/`.
- A bug fix comes with a test that catches the bug.
- Tests check what the user sees, not internals.
- No `.only` left in a test.
- No real clock, no real network, no fixed order in tests. `127.0.0.1` on a port the system picks is allowed: a server test needs a socket, and nothing leaves the machine.

## Security

- No keys, tokens, passwords or private user content in logs.
- Validate data from outside before using it.
- A new dependency needs a reason in the PR description.
