# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` runs everything and exits non-zero if anything fails. It runs, in order, stopping at the first failure:

1. `npm run lint`: ESLint (frontend), ruff check and ruff format (backend)
2. `npm run typecheck`: tsc (frontend and e2e), pyright (backend)
3. `npm run audit`: npm audit and pip-audit
4. `npm run test:api`: backend unit tests (pytest, coverage must be 90% or more)
5. `npm run test:web`: frontend unit tests (Vitest, coverage must be 80% or more)
6. `npm run test:e2e`: end-to-end tests (Playwright, with installed Chrome; starts the app on its own test database)

Run `npm test` before you call a piece of work done, and fix every failure. Don't skip, `.only` or loosen tests to make it pass: a stray `.only` fails the run.
