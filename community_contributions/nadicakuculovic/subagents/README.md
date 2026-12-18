# Week 1 Day 5: reviewer and ui-check subagents

Two Claude Code subagents from `.claude/agents/` in my build of Accountable.

- `reviewer.md` reviews a branch or a commit against `docs/REVIEW.md` and reports findings by severity. It only reads.
- `ui-check.md` checks the running app in the browser with the Playwright MCP server, page by page in light and dark mode, against the brand skill and the spec.

The reviewer's Bash is limited to read-only commands by a PreToolUse hook, since a subagent's tool list can't restrict which shell commands it runs. The hook splits each command at `|`, `&&`, `||`, `;` and `&`, and allows it only if every part runs a read-only program (git diff, log, show, status and the like, or grep, find without `-exec`/`-delete`, cat, head, tail, wc, ls). Command substitution and redirects other than to `/dev/null` are blocked. The script is in my fork: [.claude/hooks/reviewer-read-only.mjs](https://github.com/nadicakuculovic/accountable/blob/3e65713eac9d2ee5ffd38a8f40d53b91ebfa8e69/.claude/hooks/reviewer-read-only.mjs).
