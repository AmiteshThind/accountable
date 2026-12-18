# Subagents: reviewer and ui-check

Two Claude Code subagents from my Accountable build (Week 1 Day 5).

- `reviewer.md`: reviews a branch against `docs/REVIEW.md` and reports findings by severity. Read-only.
- `ui-check.md`: drives the running app with Playwright, screenshots each page and reports anything off-brand or broken. Changes no code.

Each one runs a PreToolUse hook script that limits what it can do:

- reviewer: [allow-read-only.sh](https://github.com/isabellebidou/accountable/blob/main/.claude/hooks/allow-read-only.sh) allows only one read-only git or grep command at a time.
- ui-check: [check-screenshot-path.sh](https://github.com/isabellebidou/accountable/blob/main/.claude/hooks/check-screenshot-path.sh) only lets screenshots be saved in `.playwright-mcp/`.

My build: https://github.com/isabellebidou/accountable
