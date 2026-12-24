# Status

The MVP is built. Phases P0–P10 of `docs/changes/mvp/plan.md` are done, and `npm test` passes. Not done yet: the check by hand on Windows (P10 step 4), and nothing has been committed.

Dark mode is built on the `dark-mode` branch (`docs/changes/dark-mode/`), and `npm run check` passes. Not done yet: the check by hand in a real browser by a person, the review's findings, and the commits.

Sign-in, search and the user menu are being built from `docs/changes/multi-user/plan.md`. Phases 1 to 3 of 9 (migrations, Postgres, the sign-in screen) are done, and the app runs on Supabase. Phase 4 (the backend refuses strangers) is built. Phase 5 (Render) is built and works with `npm start` on Supabase, but **isn't deployed yet**. Waiting on a person: signing in with a real Supabase account, and checking the sign-in screen by hand in light and dark mode. `docs/spec.md` already describes the finished change, so it's ahead of the app until phase 9.

The assistant is built on the `aiassistant` branch (`docs/changes/aiassistant/`). Waiting on a person: choosing a faster model or a longer time limit (free models often run out of time), the check by hand of the panel in light and dark mode, and running it with `npm start` on Supabase, because the assistant's read-only connection has only been tested on SQLite. Its top bar holds only the "Assistant" button until the multi-user change adds search and the user menu.

## How to run Accountable

You need three things installed:
- **Node.js 24 or later**, which includes npm
- **uv**, from https://docs.astral.sh/uv/. It installs Python 3.12 by itself if you don't have it.
- **Google Chrome**, for the end-to-end tests
- **gitleaks**, for `npm run check` (`brew install gitleaks` on Mac; other systems at https://github.com/gitleaks/gitleaks)

The first time only, from the repo folder:

```
npm install
uv sync
```

Then start the app on its own, with sample data and stand-ins for signing in and for the AI model. It needs no account and never touches the team's data:

```
npm run dev:offline
```

Sign in as `jane.smith@example.com` or `sam.lee@example.com` with the password `offline-only`.

To run it on the team's **live** data in Supabase instead, copy `.env.example` to `.env`, fill in its first three settings, and use `npm run dev`. The assistant also needs `OPENROUTER_API_KEY`, from https://openrouter.ai/keys. Without it, only the assistant is off. If a setting is missing, the app stops and names it.

Open http://127.0.0.1:5173 in your browser. It opens on the dashboard once you're signed in. The API runs at http://127.0.0.1:8765, and the page reaches it through `/api`. Press Ctrl+C to stop everything.

The offline data lives in `data/offline.db`. The first start fills a new database with sample data. `data/accountable.db`, from before Supabase, is no longer used. The ports can be changed with `ACCOUNTABLE_WEB_PORT` and `ACCOUNTABLE_API_PORT`. Both servers only accept connections from this computer.

### Put it on Render

1. Merge to `main` on GitHub. Render deploys only from there, and only when CI passes.
2. In Render, choose **New > Blueprint** and connect the repo. It reads `render.yaml`.
3. Enter the settings when it asks: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `OPENROUTER_API_KEY`, the same as in `.env`. Render only asks when the service is first set up, so on one that's already running, add `OPENROUTER_API_KEY` under **Environment**.
4. Open the `onrender.com` address and sign in.

On the free plan the app sleeps after 15 minutes without visits, and takes about a minute to wake.

### Other commands

| Command | What it does |
|---|---|
| `npm run seed` | Resets the database in `DATABASE_URL` to the sample data. It refuses a Supabase database unless you add `-- --delete-shared-data`, because that deletes the whole team's records |
| `npm run build`, then `npm start` | Runs the built app as one service on the live data, the way Render does, at http://127.0.0.1:8765 |
| `npm run check` | The full quality gate: gitleaks, then `npm test` |
| `npm run check:quick` | The same, without the end-to-end tests |
| `npm run format` | Fixes formatting with Prettier and ruff |
| `npm run secrets` | gitleaks over the git history and the working tree |
| `npm run prepare` | Installs the git pre-commit hook (runs by itself on `npm install`) |
| `npm test` | Runs every check in order, and stops at the first one that fails: lint, type checks, audits, pytest, Vitest, then Playwright |
| `npm run lint` | Prettier's check, ESLint, Ruff, and Ruff's format check |
| `npm run typecheck` | TypeScript (app and e2e), Pyright and ty |
| `npm run audit` | `npm audit` and `pip-audit`, failing on high-severity issues |
| `npm run test:api`, `test:web`, `test:e2e` | One test suite on its own |

The end-to-end tests build the app and start it on port 8791, against a fresh sample database in the system's temp folder, so they never touch your data. They use the production build with its strict Content-Security-Policy.

## Progress

| Phase | State |
|---|---|
| P0 Tooling and commands | Done |
| P1 Quality checks and test set-up | Done |
| P2 Backend core and local security | Done |
| P3 Backend records and rules | Done |
| P4 Backend activities, timelines, deletes and moves | Done |
| P5 Sample data | Done |
| P6 Frontend shell and UI kit | Done |
| P7 Organizations, contacts and deals | Done |
| P8 Pipeline | Done |
| P9 Dashboard | Done |
| P10 Prove it | Done, except the Windows check |

### Test results

- **pytest:** 208 tests. Coverage of `backend/domain` and `backend/features` is 98% (the minimum is 90%).
- **Vitest:** 96 tests. Coverage of `src/domain` and `src/shared/lib` is 99% (the minimum is 80%).
- **Playwright:** 57 tests in Chrome, covering success criteria 1–6, security, the keyboard, 1024px layout and performance. Every test fails on a browser console error and runs an axe accessibility check on each page it opens.
- **Performance:** with about 1,000 extra records of each kind, every table, the pipeline and the dashboard load and respond in under a second.
- ESLint, Ruff, TypeScript and Pyright are clean, and the audits find no high-severity issues.

### Notes from building

- **Accessibility fixes found by axe:** muted text was a little too light (raised to 72% ink, at least 4.7:1 everywhere), as was the Lost badge. Funnel links and pipeline cards no longer use labels that hide their visible text. The not-found page now has a heading.
- **Focus after dialogs:** the dialogs open without a Radix trigger, so they now remember what had focus and return focus to it when they close.
- **Keyboard moves on the board:** dnd-kit's helper treated a card slightly to the right in the same column as "to the right". Left and Right now jump to the neighbouring column at the same height.
- **Deleting from a record page** no longer asks the server for the deleted record again (which caused a 404 in the console).
- **Tables at 1024px:** less important columns (main contact and expected on Deals, job title and phone on Contacts) hide below 1280px, and the table scrolls inside its panel if it still needs to.
- **Sample data:** the random seed is 7, chosen because its numbers look more realistic on the dashboard.
- **"Today":** the e2e tests use this computer's real date for both the seed and the browser, so a run that crosses midnight could fail. Every other test pins the date.
- **Checked by eye in Chrome** at 1440px and 1024px: dashboard, pipeline, deals and a deal page against mockup D, with no console errors. At 1440px the board scrolls sideways to show Lost. In the mockup, which is 1680px wide, all six columns fit.
- **Not checked:** Windows and Linux.

### Dark mode

- **What it does:** a "Dark mode" switch at the foot of the sidebar (G8). Light is the default. The choice is kept in the browser under `accountable:theme`, and `frontend/public/theme.js` applies it before the first paint.
- **Colours:** every colour is now a token in `frontend/src/shared/styles/tokens.css`, with dark values under `:root[data-theme="dark"]`. About 60 colour values that were spread across components moved into tokens. `tokens.test.ts` fails if a colour value appears anywhere else, or if a colour token that should change has no dark value.
- **Light mode unchanged:** full-page screenshots of every section, taken before and after, differ only in timestamps, the new toggle and sub-pixel rounding (at most 1/255).
- **Tests:** 15 new Vitest tests (the mode, the toggle, the token guard, and that every token the spec names exists) and 6 new Playwright tests (`e2e/specs/theme.spec.ts`). The Playwright tests cover the toggle, remembering the mode after a reload with no flash, every section, the keyboard, charts, tooltips, dialogs and toasts, and axe in dark mode on the dashboard and the pipeline.
- **Found while building:** axe flagged the pipeline's "Add deal" buttons right after switching, because buttons fade their colour over 120ms. Once settled they pass, so the accessibility test loads the page again in dark mode before checking.
- **Screenshots:** `docs/changes/dark-mode/`: dashboard and pipeline, light and dark.

## History

- 2026-12-21: `docs/intent.md` (now `docs/changes/mvp/intent.md`) refined after a scope interview.
- 2026-12-21: `docs/spec.md` written, then updated with the agreed decisions, design option D and the local security requirements (X1–X11).
- 2026-12-21: four design options mocked up in `docs/mockups/`. Option D was chosen: option A's dashboard with a switchable trend chart, and option C's pipeline.
- 2026-12-21: `docs/plan.md` (now `docs/changes/mvp/plan.md`) written: 11 phases (P0–P10), risks and proof.
- 2026-12-21: P0 done.
- 2026-12-21: P1–P10 built and tested (not committed). Windows check still to do.
- 2026-12-21: `npm test` checked: it runs lint, typecheck, audit, backend and frontend unit tests and the e2e tests, and fails if any fail. A stray `.only` now fails the run in Vitest and Playwright. Testing section added to `AGENTS.md`. All pass: 208 pytest, 96 Vitest, 57 Playwright.
- 2026-12-21: compared the running app with the option D mockups in Playwright and fixed the differences. Four CSS-module rules never applied because they targeted global classes (`.mono`, `.muted`, `.count`) without `:global()`: the funnel counts, the "total" word on the Won and Lost columns, the closed-column vertical labels and the record-page section counts. Also fixed: "Open total" now uses the label font, Won and Lost card footers wrap instead of cutting off money, sidebar icons and footer text match the mockup, "Upcoming" has no count, and the seed varies won and lost deals by month (still 60 deals) so the trend chart has a shape. `npm test` passes.
- 2026-12-22: docs reorganized for future changes. The MVP's intent and plan moved to `docs/changes/mvp/`. `docs/spec.md` rewritten to describe the whole product as it stands, with the problem statement and scope brought in from the intent, and the build's adjustments (72% muted text, the Lost text shade, columns that hide below 1280px). `AGENTS.md` and `docs/REVIEW.md` updated to match. No code changed.
- 2026-12-22: `npm run check`, `check:quick` and `format` added. New checks: Prettier, a complexity limit of 15 (ESLint `complexity`, ruff `C901`), ty and gitleaks (`.gitleaks.toml` allows git-ignored files such as `.env`). Fixed what they found without loosening a rule: the frontend reformatted with Prettier; seven functions split up (deal and contact forms, the API client, website validation, the security middleware and the seed generator, whose output is unchanged); and two type errors ty found in `backend/domain/validation.py` and a stage test.
- 2026-12-22: hooks added. A lefthook pre-commit hook (`lefthook.yml`) formats staged files, then runs lint, types and gitleaks on the staged changes. Claude Code hooks in `.claude/settings.json`: on stop, `npm run check:quick` (blocks once with the failure, then lets the agent stop), and before a tool, a block on editing `.env`.
- 2026-12-22: CI added (`.github/workflows/ci.yml`): one `check` job on every push. It scans with gitleaks first, then installs Node 24 and uv and runs `npm run check` with the runner's Google Chrome, uploading the Playwright report (HTML, written only on CI) and traces if it fails. Not yet run on GitHub.
- 2026-12-22: dark mode built (`docs/changes/dark-mode/`): colour tokens with dark values, the sidebar toggle, the pre-paint script, 11 Vitest and 6 Playwright tests, and screenshots. `docs/spec.md` updated. `npm run check` passes: 208 pytest, 110 Vitest, 63 Playwright. Not committed.
- 2026-12-22: `docs/IMPROVE.md` followed for dark mode. Added a check that every token `docs/spec.md` names exists in `tokens.css`, an AGENTS.md rule that the check by hand goes to the person, and a fix so the stop hook runs from the project root. `IMPROVE.md` now keeps a "Seen once" list so the next round can tell when a mistake repeats. Not committed.
- 2026-12-22: fixed the CI failures in `deals.spec.ts` (a new deal missing from the list) and `activities.spec.ts` (a follow-up marked done still showing). Root cause: each request's transaction was committed when FastAPI ended the `get_conn` dependency, which by default happens after the reply is sent, so the browser's refetch could read the database before the commit. Every route now uses `Conn` (`backend/core/db.py`), which ends the transaction before the reply. A new pytest checks the write is visible to another connection when the reply starts. It failed before the fix. A probe of 300 write-then-read pairs on a real server missed 1 before the fix and none after. Not committed.
- 2026-12-23: two project subagents added in `.claude/agents/`, both on Sonnet. `reviewer` reviews the branch's changes with `docs/REVIEW.md` and reports findings by severity, using only commands that read. `ui-check` opens each page of the running app with the Playwright MCP server in light and dark mode, saves screenshots in `.playwright-mcp/` and reports anything off-brand or broken against the brand skill and `docs/spec.md`. Neither changes code. No app code changed. Not committed.
- 2026-12-23: CI now runs `npm run check:quick` instead of `npm run check`, so it leaves out the end-to-end tests. The Playwright report upload step is gone, and so is the HTML reporter the e2e config turned on only for CI. The end-to-end tests still run locally in `npm run check` and `npm test`. `AGENTS.md` updated. Not committed.
- 2026-12-23: multi-user phase 1 built. Alembic migrations in `backend/migrations/` replace `create_all` and run when the app starts or is seeded, in one transaction with the first load of sample data. Revision 1 is the original four tables. Revision 2 adds `people`, who added and last changed each record (empty until phase 4), and when an activity last changed. Databases from before migrations are brought up to date with their data kept. Unit tests that take over a second now fail, except on CI. `npm run check` passes: 221 pytest, 111 Vitest, 63 Playwright. Not committed.
- 2026-12-23: multi-user phases 2 to 4 built. **Phase 2:** settings come from `.env` or the environment, the app connects to Postgres in its own `accountable` schema over an encrypted connection, and `npm run seed` refuses shared data without a flag. A `DATABASE_URL` that can't work stops the app with a message that never shows the password. No unit test can reach Supabase: one that tries fails. **Phase 3:** the sign-in screen, the session, `npm run dev:offline`, and a stand-in for Supabase Auth in `e2e/auth-stand-in/`. **Phase 4:** every `/api` address except `/api/health` refuses a missing or bad token, and records keep who added and changed them. All the checks pass: 293 pytest, 120 Vitest, 77 Playwright. Not yet run against Supabase. Not committed.
- 2026-12-23: multi-user phase 2 run against Supabase. It created the tables and loaded the sample data (15 organizations, 45 contacts, 60 deals, 150 activities). Adding, moving and deleting records works, a restart doesn't load the sample data again, and Supabase's public API can't reach the tables. The test records were deleted. Also: `npm run dev` no longer reloads the page when test reports are written, and the stand-in for sign-in logs its requests without passwords. Not committed.
- 2026-12-23: row-level security turned on for all six tables by migration 3, and applied to the live database. A test reads the SQL every migration would run on Postgres and fails if a new table is left out. Multi-user phase 5 built: FastAPI serves the built frontend, `npm run build` and `npm start`, Render's host name and port, and `render.yaml`. The end-to-end tests now run against that one built app. Render's build and start commands were rehearsed in a clean copy with no `.env`. `npm start` was run against Supabase: records save, move and delete, and the test records were removed. All the checks pass: 307 pytest, 120 Vitest, 78 Playwright. Not deployed and not committed.
- 2026-12-23: deployed to Render. Signing in there failed because `SUPABASE_PUBLISHABLE_KEY` in Render was wrong, and the app blamed the password. It now says the key needs checking, and the build refuses a secret key. Vitest passes (121). Not committed.
- 2026-12-24: the server now checks the address it's asked to listen on before loading its heavier libraries, because the test for that sometimes went over the one-second limit. Lint, types, audits, secrets, 307 pytest and 121 Vitest pass. The end-to-end tests weren't run.
- 2026-12-24: assistant planned, not built. `docs/changes/aiassistant/intent.md` agreed, and `docs/spec.md` updated to describe the assistant as it will be (C1–C23, X17–X21, Decisions 24–28). No assistant code yet.
- 2026-12-24: assistant built on the `aiassistant` branch (`docs/changes/aiassistant/plan.md`). The reviewer's four Important findings are fixed, each with a test: Stop sent the question again, a card could leave out a change between two records with the same name, a rename wasn't noticed while a card waited, and an answer could run past 60 seconds. A trial of OpenRouter's free models with made-up data, asking for no data collection, found and proposed changes correctly, but one request in five was refused because a model was busy. On the real model with sample data (`recursive/flint-v1.1:free`), what it answered was right apart from one miscount in its wording, it proposed the right change, wouldn't delete, and wasn't fooled by the planted note. But each request took 4 to 33 seconds, so 3 of 10 questions ran out of time, and low reasoning effort didn't help. A faster model or a longer limit is needed before it's dependable. `ui-check` couldn't get a browser, so the pages were checked from screenshots in both modes at 1440px and 1024px. Known from before: the pipeline's "Add deal" buttons are 18px tall, not 36px. `npm run check` passes: 353 pytest, 136 Vitest, 89 Playwright.
- 2026-12-24: `docs/IMPROVE.md` followed for the assistant. `docs/REVIEW.md` has a new pass, that guards cover the whole rule. The retries, the logging and handing back the model's thinking were added after the review, so the reviewer hasn't seen them; they have tests. Pushed to `aiassistant` for CI.
