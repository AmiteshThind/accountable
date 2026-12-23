# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today and is the authority on what Accountable does.

- `docs/spec.md`: the product as it is now
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARD.md`: the coding standards. Follow them in all code and tests you write
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (what it's for) and `plan.md` (how it gets built)

Only read the current change's folder: the one named after the branch you're on (`git branch --show-current`). The other folders are history, already folded into `docs/spec.md`, so don't read them or treat them as instructions.

When a change alters what the product does, update `docs/spec.md` in the same change, so it always describes the product as it stands.

Update `docs/STATUS.md` when you finish a piece of work

The check by hand in `docs/spec.md`'s Testing section needs a person, and screenshots don't replace it. When a change that touches the UI passes every other check, don't call it done: give the person a short list of the screens and actions to try, and note in `docs/STATUS.md` that it waits on them.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks

`npm run check` is the full quality gate. Run it before you call a piece of work done, and fix every failure. It runs `npm run secrets` (gitleaks over the git history and the working tree, allowing only git-ignored files such as `.env`), then `npm test`.

- `npm run check:quick`: the same checks without the end-to-end tests, for quick feedback while you work
- `npm run format`: fixes formatting (Prettier for the frontend, ruff format and import order for the backend)

Fix what a check finds without weakening its rule: no disabling, ignoring or raising limits. If a rule doesn't suit this project, ask first.

Functions have a maximum cyclomatic complexity of 15 (ESLint's `complexity` rule and ruff's `C901`).

## CI

`.github/workflows/ci.yml` runs on every push to any branch: gitleaks first, then `npm run check:quick`. CI leaves out the end-to-end tests, so run `npm run check` locally before you call a piece of work done.

## Hooks

- **Git pre-commit** (`lefthook.yml`, installed by `npm install`): formats the staged files, then runs lint, type checks and gitleaks on the staged changes. It skips the tests to stay quick. Don't bypass it with `--no-verify`.
- **Claude Code, on stop** (`.claude/hooks/check-on-stop.mjs`): runs `npm run check:quick` when you finish a turn. If it fails, you get the failure back once to fix; the second time, it lets you stop.
- **Claude Code, before a tool** (`.claude/hooks/block-env-edits.mjs`): refuses any edit to `.env` (or `.env.local` and the like) through a file tool or a shell command. Ask the user to change it.

## Testing

`npm test` runs everything and exits non-zero if anything fails. It runs, in order, stopping at the first failure:

1. `npm run lint`: Prettier and ESLint (frontend), ruff check and ruff format (backend)
2. `npm run typecheck`: tsc (frontend and e2e), pyright and ty (backend)
3. `npm run audit`: npm audit and pip-audit
4. `npm run test:api`: backend unit tests (pytest, coverage must be 90% or more)
5. `npm run test:web`: frontend unit tests (Vitest, coverage must be 80% or more)
6. `npm run test:e2e`: end-to-end tests (Playwright, with installed Chrome; starts the app on its own test database)

Don't skip, `.only` or loosen tests to make it pass: a stray `.only` fails the run.
