# Plan: building the Accountable MVP

This plan builds what `docs/intent.md` asks for, as designed in `docs/spec.md` (option D in `docs/mockups/`). The IDs in brackets, such as (R1) or (B2), point to the spec's requirements. Every requirement in the spec is assigned to a phase.

It has four sections: the files that change, the order of work, the risks and the proof. No code has been written yet.

**Out of scope, by agreement:** anything only needed to deploy the app, such as sign-in, per-user access rules, rate limiting, backups and edit conflicts between users. Those belong in the later deployment intent. **In scope:** hardening the app for local use (spec requirements X1–X11), and quality checks from the first commit.

## 1. Files that change

The code is grouped by feature, so everything about deals, for example, sits together in the backend and in the frontend. Rules that don't touch the database sit in a `domain` folder on each side, so they can be unit tested on their own. Everything is new except three docs. `README.md` is left alone.

### Repo root

- `package.json`: the npm workspace for `frontend/`, with `engines` set to Node 24 or later. Its scripts:
  - `dev` runs both servers, using `concurrently`
  - `test` runs every check and test below, in order, and fails if any fails
  - `seed` resets the database to the sample data
  - `lint`, `typecheck` and `audit` can also be run on their own

  `cross-env` sets environment variables the same way on Mac, Linux and Windows.
- `package-lock.json`: written by npm.
- `pyproject.toml` and `uv.lock`: Python 3.12, FastAPI, Uvicorn, SQLAlchemy and Pydantic. For development: pytest, pytest-cov, httpx, Hypothesis, Ruff, Pyright and pip-audit. The settings for Ruff, Pyright, pytest and coverage live here too.
- `.gitignore`: add `data/`. Database files are already ignored.

### Backend (`backend/`, a Python package)

- `backend/app.py`: builds the app, adds the security middleware, mounts each feature's routes, creates the tables on startup and seeds an empty database (S5).
- `backend/__main__.py`: starts Uvicorn on `127.0.0.1`, and refuses any other host unless a deliberate setting allows it.

#### `backend/core/`: shared plumbing

- `config.py`: settings from the environment. `ACCOUNTABLE_DB` sets the database path (default `data/accountable.db`), and the host and ports are set here too.
- `db.py`: the engine and connections, with `PRAGMA foreign_keys = ON` on every connection (Decision 12).
- `schema.py`: the four tables, their checks and indexes, in SQLAlchemy Core.
- `clock.py`: "today", taken from `?today=` or the computer's local date. Timestamps are stored in UTC.
- `errors.py`: one error format, `{"detail": "..."}`, with no stack traces in replies.
- `security.py`, the middleware that:
  - checks the Host header
  - accepts only JSON request bodies
  - limits request size
  - adds the security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`)

#### `backend/domain/`: pure rules, no database

- `stages.py`: stages in order, their usual probabilities, and which are open or closed (R1, R2).
- `deals.py`: expected revenue, late, the probability when a stage changes, the close date on Won or Lost, and the stage-change wording (R1–R5).
- `followups.py`: overdue and upcoming (Decision 7).
- `validation.py`: email, and website with `http`/`https` only and `https://` added when missing (R6). Also the length limits.

#### `backend/features/`: one folder per feature

Each of `organizations/`, `contacts/`, `deals/`, `activities/` and `dashboard/` holds:
- `models.py`: Pydantic models for requests and replies
- `service.py`: the database work and the business rules
- `routes.py`: the API endpoints from the spec

The extras:
- `deals/positions.py`: card order within a column, using midpoints and renumbering when gaps get too small.
- `activities/timelines.py`: both timelines (P4, Decision 5).
- `stages/routes.py`: `GET /stages`.

#### `backend/seed/`

- `sample_data.py`: the made-up organizations, people, deal names and notes.
- `generate.py`: builds the dataset relative to "today" from a fixed random seed (S1–S4, Decision 10).
- `__main__.py`: `python -m backend.seed`, which resets and fills the database (G3).

#### `backend/tests/`

- `conftest.py`: a fresh temporary database and a test client for each test, with a pinned "today".
- `unit/`, `api/` and `security/`: see Proof.

### Frontend (`frontend/`)

- `package.json`, `vite.config.ts` (with `/api` proxied to the backend), `tsconfig.json` (strict), `eslint.config.js`, `vitest.config.ts` and `index.html`.
- **Dependencies:** react, react-router, @tanstack/react-query, @tanstack/react-table, @dnd-kit/core, @dnd-kit/sortable, recharts, the Radix UI primitives, react-hook-form, zod, date-fns, lucide-react, and the `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono.
- **Development dependencies:** vitest, @testing-library/react, @testing-library/user-event, jsdom, eslint (with the react, react-hooks and jsx-a11y plugins) and typescript.

#### `frontend/src/app/`

- `main.tsx`, `App.tsx`, `routes.tsx` and `providers.tsx` (React Query and toasts).
- `Layout.tsx` and `Sidebar.tsx`.
- `shortcuts.ts`: `/` focuses the search box.

#### `frontend/src/shared/`

- `styles/`: `tokens.css` (colors, type, spacing and shadows from the spec), `global.css` and `fonts.ts`.
- `api/`: `client.ts` (fetch with JSON only and readable errors) and `queryKeys.ts`.
- `lib/`: `format.ts` (money, dates, relative time, shortened axis amounts) (G5) and `storage.ts` (choices remembered in the browser).
- `ui/`: Button, Dialog (warns about unsaved changes), ConfirmDeleteDialog, Toast, Badge, StageChip, SegmentedControl, SearchBox, DataTable (search, sort, paging, empty states), EmptyState, PageHeader and SafeLink (only follows `http`/`https`, with `rel="noopener noreferrer"`).

#### `frontend/src/domain/`

- `stages.ts`, `deals.ts` and `followups.ts`: the same rules as the backend's `domain`, for showing figures straight away.

#### `frontend/src/features/`: one folder per feature

Each has its own API hooks, pages, components and tests.
- `organizations/`: OrganizationsPage, OrganizationPage, OrganizationForm.
- `contacts/`: ContactsPage (with the status filter and counts), ContactPage, ContactForm.
- `deals/`: DealsPage, DealPage, StageStepper, DealForm.
- `activities/`: Timeline, TimelineEntry, LogActivityForm, ActivityForm.
- `pipeline/`: PipelinePage, BoardFigures, Board, Column, DealCard, PipelineFilter, and `useMoveDeal` (optimistic moves).
- `dashboard/`: DashboardPage, Greeting, KeyFigures, TrendChart, PipelineFunnel, FollowUps, RecentActivity.

Unit tests sit next to their files, as `*.test.ts` and `*.test.tsx`.

### End-to-end tests (`e2e/`)

- `playwright.config.ts`: uses the installed Chrome. It starts the backend and frontend on their own ports, against a seeded database in a temporary folder, with a pinned "today".
- `support/fixtures.ts`: fails a test on any browser console error (G7) and runs an axe accessibility check on each page visited.
- `support/drag.ts`: drags a card with real mouse steps.
- `support/api.ts`: reads counts from the API, so tests don't hard-code numbers from the sample data.
- `specs/*.spec.ts`: see Proof.

### Docs

- `docs/STATUS.md`: how to install and run the app, and progress after each phase.
- `docs/plan.md`: this file. Each phase is ticked off when it's done.
- `docs/spec.md`: only changed if building shows the spec needs fixing.

## 2. Order of work

There are 11 phases. Each ends with `npm test` passing, `docs/STATUS.md` updated and one commit, so each can be reviewed on its own. Tests are written in the same phase as the code they cover. The backend comes first so the UI is built against a real API, and quality checks come before any feature code.

### P0: Tooling and commands ✅ done

1. Root `package.json` with the workspace and scripts, and `pyproject.toml`, then `npm install` and `uv sync`.
2. An empty FastAPI app with `GET /api/health`, and an empty Vite + React app.
3. `npm run dev` starts both, and the frontend reaches the backend through the proxy.
4. Run instructions in `STATUS.md`.
   - **Done when:** `npm run dev` works on a clean checkout. (G1)

### P1: Quality checks and test set-up ✅ done

1. Set up strict TypeScript, ESLint (including jsx-a11y, and a ban on `dangerouslySetInnerHTML`), Ruff and Pyright.
2. Set up pytest with coverage (at least 90% for `backend/domain` and `backend/features`), and Vitest with coverage (at least 80% for `src/domain` and `src/shared/lib`).
3. Run `npm audit` and `pip-audit`, failing on high-severity issues.
4. Set up Playwright with the console-error and axe fixtures, and one smoke test.
5. `npm test` runs, in order: lint, type checks, audits, pytest, Vitest, then Playwright.
   - **Done when:** `npm test` is green, and fails when any one check is deliberately broken. (G7, X6, X11)

### P2: Backend core and local security ✅ done

1. Config, the database connection with foreign keys on, the schema with its checks and indexes, the clock and the error format.
2. Security middleware:
   - only `localhost` and `127.0.0.1` in the Host header
   - JSON only for request bodies
   - a 1 MB request limit
   - length limits on every text field
   - the security headers
3. The server listens on `127.0.0.1` only.
   - **Done when:** the schema tests and every security test in Proof pass. (G2, X1–X4, X7–X9)

### P3: Backend records and rules ✅ done

1. `backend/domain`: stages, probabilities, late, expected revenue, close date on Won or Lost, the stage-change wording and validation.
2. Organizations, contacts and deals: create, read, list, update and delete, with the required fields. The organizations list includes its counts and open value. `GET /stages`.
3. Stage changes through PATCH apply R1, R4 and R5. The main contact must belong to the deal's organization (R7). Status never changes by itself (R8).
   - **Done when:** the unit and API tests for R1–R8 pass. (R1–R8)

### P4: Backend activities, timelines, deletes and moves ✅ done

1. Activities and follow-ups. `stage_change` entries can't be edited or deleted (Decision 6).
2. Contact and deal timelines, newest first. Deal activities show on the main contact's timeline (Decision 5).
3. The delete rules and the three delete-impact endpoints.
4. `POST /deals/{id}/move`, with midpoint positions and renumbering.
   - **Done when:** every API route in the spec exists and is tested. (D1–D5, P4, the backend side of B2)

### P5: Sample data ✅ done

1. The generator, relative to "today", from a fixed seed.
2. A new database is seeded on first start, and `npm run seed` resets it.
   - **Done when:** the seed tests pass, and the API returns lively data. (S1–S5, G3)

### P6: Frontend shell and UI kit ✅ done

1. Tokens, bundled fonts, global styles, layout and sidebar, matching mockup D.
2. Router with every route, the API client, React Query, toasts and formatting.
3. The UI kit:
   - Button and Badge
   - Dialog, with the warning about unsaved changes
   - ConfirmDeleteDialog
   - StageChip and SegmentedControl
   - SearchBox and SafeLink
   - DataTable and EmptyState
4. The frontend `domain` logic.
   - **Done when:** every route renders in the layout at 1440px and 1024px, the UI kit and logic tests pass, and fonts load from the bundle. (G4, G5, X5, X10)

### P7: Organizations, contacts and deals ✅ done

- **P7a: Tables.** Organizations, contacts and deals, with:
  - search, sort and paging
  - add, edit and delete
  - empty states
  - the `/` and Enter keys
  - the contacts status filter with counts
  - the Late badge on deals

  (T1–T7)
- **P7b: Record pages.** Linked records on each page, adding a contact or deal from an organization, and the deal page's stage stepper. (P1–P3)
- **P7c: Timelines.** Showing them, logging an activity (defaulting to now), editing and deleting activities, and marking follow-ups done. (P4, P5)
  - **Done when:** criteria 2, 3 and 5 of the intent pass as e2e tests.

### P8: Pipeline ✅ done

- **P8a: Board.** Six columns with their headers, probability bars, cards and the four figures above the board. (B1, B3, B10)
- **P8b: Dragging.** Between and within columns with dnd-kit. Figures update at once, the card goes back if the server refuses, and the order survives a reload. (B2, B4)
- **P8c: Extras.** Add a deal in a column, collapse Won and Lost (remembered), late cards, and the filter with "3 of 14" counts. (B5–B7, B9)
- **P8d: Keyboard.** Moving cards with the keyboard, with announcements for screen readers. (B8)
  - **Done when:** criterion 4 of the intent passes as an e2e test, and the board matches `option-d-pipeline.png`.

### P9: Dashboard ✅ done

- **P9a: Endpoint.** `GET /api/dashboard`, giving every figure in one reply. (H7)
- **P9b: Figures.** The greeting by time of day, the five key figures, and the pipeline panel, where clicking a stage opens the pipeline. (H1, H4)
- **P9c: Trend chart.** Both views, the switch with arrow-key support, the view remembered, and brand-styled tooltips. (H2, H3)
- **P9d: Lists.** Follow-ups with check boxes, and recent activity. (H5, H6)
  - **Done when:** criteria 6 and 7 of the intent pass as e2e tests, and the page matches both option D dashboard screenshots.

### P10: Prove it ✅ done, except the Windows check (step 4)

1. Fill any gaps so every success criterion and every requirement ID has a test.
2. A performance test with about 1,000 records of each kind. (G6)
3. A visual pass on every screen against mockup D and the brand, at 1440px and 1024px.
4. A Windows check by hand: install, `npm run dev`, `npm test` and `npm run seed`.
5. The walk-through in Chrome as a salesperson would use it, with the console open. (Criterion 8)
6. Final `STATUS.md`.
   - **Done when:** everything in Proof passes and the walk-through finds nothing open.

## 3. Risks

Each risk has a severity for the MVP running locally, how it's handled, and how confident we can be.

### High

- **Other websites reaching the local API.** A website open in the browser can send requests to `localhost`, including through a trick called DNS rebinding, and read or delete CRM data.
  - **Handled by:** listening on `127.0.0.1` only, checking the Host header, accepting JSON only (which forces a browser permission check that we refuse), and no CORS.
  - **Confidence:** solid once P2 is done, and each part has a test.
- **Losing data through deletes.** Deletes can't be undone.
  - **Handled by:** foreign keys on every connection, every delete rule tested against the real database, and exact counts in every delete dialog.
  - **Confidence:** solid.
- **Changes not being saved.**
  - **Handled by:** e2e tests that reload the page and restart the server.
  - **Confidence:** solid.

### Medium

- **Commands on Windows.** Windows is a requirement, but development happens on a Mac.
  - **Handled by:** `cross-env`, `uv run` and npm scripts only, plus the check by hand in P10.
  - **Confidence:** not fully solid. CI on all three systems would close it if a GitHub repo is set up.
- **Drag and drop.** Sortable columns with optimistic updates and rollback are the hardest piece of UI.
  - **Handled by:** dnd-kit's sortable presets, building it in its own step (P8b), and testing with both the mouse and the keyboard.
  - **Confidence:** fairly solid.
- **Dates and time zones.** Overdue items or monthly figures could be wrong around midnight, month ends or clock changes.
  - **Handled by:** one rule for "today" (the browser's date, sent as `?today=`), plain dates for close and follow-up dates, UTC timestamps, and a pinned date in every test.
  - **Confidence:** solid.
- **Stored links and script injection.** A `javascript:` link or script text in a note could run.
  - **Handled by:** `http`/`https`-only links on both sides, SafeLink, React escaping, the ESLint ban on raw HTML, a CSP header, and e2e tests that save harmful text.
  - **Confidence:** solid.

### Low

- **SQL injection.** SQLAlchemy Core keeps values apart from the SQL, and there's no raw SQL. Tested with injection strings. Solid.
- **Huge inputs.** Size and length limits, tested. Solid.
- **Card order precision.** Renumbering when gaps get small, tested. Solid.
- **Console errors appearing late.** Checked in every e2e test from P1. Solid.
- **Vulnerable dependencies.** Audits run in `npm test`. Solid, though it needs updates over time.
- **Node version.** This machine has Node 24.18, and the stack names Node 26. `engines` is set to 24 or later, and no newer features are used. Solid.
- **Ports already in use.** The e2e tests use their own fixed ports and fail with a clear message if those are taken. Solid.

### Judgment rather than safety

- **Chart styling, brand contrast and "visually stunning".** Recharts needs work to match the brand, and tests can't prove the result looks right.
  - **Handled by:** axe contrast checks, the P10 visual pass against mockup D, and the walk-through.

### Accepted for the MVP

- **The deployment risks:** no sign-in, Render's disk being wiped on each deploy, users in different time zones, secrets, rate limits, backups and edit conflicts. These only matter once the app is deployed, and they belong to the later intent. The server's refusal to listen on anything but `127.0.0.1` stops this MVP being exposed by accident.
- **Scope creep.** Anything the intent lists as out of scope stays out.

## 4. Proof

`npm test` runs everything below except the checks by hand, and must pass at the end of every phase.

### Static checks and audits

- Strict TypeScript, ESLint (including jsx-a11y and the raw-HTML ban), Ruff and Pyright all pass with no errors.
- Coverage minimums: 90% for the backend's domain and features, 80% for the frontend's domain and shared libraries.
- `npm audit` and `pip-audit` find no high-severity issues.

### Backend unit tests (pytest, `backend/tests/unit/`)

- `test_stages.py`: order, usual probabilities, and open versus closed.
- `test_deal_rules.py`:
  - a new deal's probability
  - the reset on a stage change
  - a probability set by hand is kept
  - the close date on Won or Lost, and kept on leaving them
  - expected revenue
  - late, at the edge of today
  - the stage-change wording
- `test_followups.py`: overdue and upcoming at the 14-day edge, with done ones left out.
- `test_validation.py`: emails; websites with `https://` added and `javascript:` refused; length limits. Hypothesis tests feed in random text and numbers.

### Backend API tests (pytest, `backend/tests/api/`)

- `test_schema.py`: tables are created, foreign keys are on, and the checks hold (one of contact or deal per activity, probability 0–100, value 0 or more).
- `test_organizations.py`, `test_contacts.py` and `test_deals.py`:
  - create, read, list, update and delete
  - required fields
  - an unknown id gives 404 and bad input gives 422, with readable messages
  - the counts and open value on the organizations list
  - a stage change through PATCH
  - the main contact must belong to the organization (R7)
  - status never changes by itself (R8)
- `test_activities.py`: log, edit and delete notes, calls and emails, and mark follow-ups done. Changing a `stage_change` entry is refused.
- `test_timelines.py`: both timelines newest first; deal activities on the main contact's timeline, following a change of main contact.
- `test_delete_rules.py`:
  - D1 removes the organization's contacts, deals and activities, and nothing else
  - D2 removes the contact's activities and clears them as main contact
  - D3 removes the deal's activities
  - D4 removes only the one activity
  - every delete-impact count matches what is actually deleted (D5)
- `test_move.py`:
  - between and within columns, and to the top or bottom
  - lands between its neighbours
  - renumbering after many moves
  - the order survives a re-read
- `test_dashboard.py`, against hand-counted data:
  - the key figures
  - both 12-month series, including empty months
  - funnel values and expected revenue
  - follow-up groups
  - recent activity order and its limit of 8
  - changes after a deal is won or a follow-up is added
- `test_seed.py`:
  - S1–S4 hold, including every stage and status, won and lost in all 12 months, 3 or more late deals, and 3 or more overdue and 5 or more upcoming follow-ups
  - the same "today" gives the same data
  - seeding again resets the data
  - the first start seeds only an empty database

### Backend security tests (pytest, `backend/tests/security/`)

- `test_host_and_origin.py`: an unknown Host header is refused, and no CORS headers are sent.
- `test_content_type.py`: `text/plain` and form bodies are refused on every write.
- `test_limits.py`: oversized requests and over-long fields are refused with 413 or 422.
- `test_injection.py`: SQL injection strings in search, sort and every text field are stored and returned as plain text, and no table is harmed.
- `test_errors.py`: no stack traces or internal paths in any error reply.
- `test_headers.py`: CSP, `X-Content-Type-Options` and `Referrer-Policy` are on every reply.
- `test_bind.py`: the server refuses to start on a host other than `127.0.0.1` without the deliberate setting.

### Frontend unit tests (Vitest)

- `shared/lib/format.test.ts`: $12,500 with no cents, shortened axis amounts, US dates, "Today" and "Tomorrow", relative times.
- `domain/deals.test.ts`:
  - open and late
  - expected revenue
  - column and board totals, including after a simulated move
  - closing this month
  - filter matching on deal, organization and contact
- `domain/followups.test.ts`: overdue and upcoming at their edges.
- `shared/ui/DataTable.test.tsx`: search, sort cycling up, down and off, paging text, and both empty states.
- `shared/ui/Dialog.test.tsx`: warns before closing with unsaved changes.
- `shared/ui/ConfirmDeleteDialog.test.tsx`: shows the counts, and only deletes after confirming.
- `shared/ui/SegmentedControl.test.tsx`: mouse and arrow keys, and correct `aria-selected` values.
- `shared/ui/SafeLink.test.tsx`: renders `http`/`https` links, and refuses `javascript:` and `data:`.
- `features/*/…Form.test.tsx`: required fields, error messages, the deal form's stage when opened from a column, and the main-contact picker limited to the organization.
- `features/pipeline/Column.test.tsx`: header figures, "3 of 14" when filtered, collapse remembered, the Late badge.
- `features/pipeline/useMoveDeal.test.ts`: the optimistic update, and rollback with a message when the server refuses.
- `features/dashboard/TrendChart.test.tsx`: Revenue won is the default, the switch changes the title, total and legend, and the view is remembered.

### End-to-end tests (Playwright with Chrome, `e2e/specs/`)

Every test fails on a console error and runs an axe check on each page it visits.

- `smoke.spec.ts` (criterion 1): opens on the dashboard, and every page shows sample data.
- `organizations.spec.ts` (criterion 2):
  - add, search, sort, edit and delete
  - the delete dialog shows the counts
  - the contacts and deals are gone afterwards (D1)
- `contacts.spec.ts` (criteria 2 and 3):
  - add contacts at each status and filter by them, with the counts
  - search, sort and edit
  - deleting a contact leaves their deals with no main contact (D2)
  - the record page shows the organization and deals
- `deals.spec.ts` (criteria 2 and 3):
  - add, search, sort, edit and delete
  - the Late badge
  - the stage stepper updates the probability, close date and timeline
- `persistence.spec.ts` (criterion 2): changes survive a reload and a server restart, and `npm run seed` brings the sample data back.
- `pipeline.spec.ts` (criterion 4):
  - drag to another column and check the deals list
  - drag within a column and reload
  - totals update at once
  - add a deal in a column
  - late cards stand out
  - collapse Won and Lost
  - the filter narrows the cards
  - a keyboard move works
- `activities.spec.ts` (criterion 5):
  - log a note, call and email with follow-ups on a contact and a deal
  - entries appear newest first, with stage changes included
  - a deal's activity shows on its main contact
  - edit and delete an activity
  - mark a follow-up done, and it leaves the dashboard
- `dashboard.spec.ts` (criteria 6 and 7):
  - the figures match the API
  - winning a deal changes them
  - new and overdue follow-ups land in the right group
  - the trend chart switches views
  - clicking a funnel stage opens the pipeline
- `security.spec.ts`:
  - names and notes containing `<script>` and `<img onerror>` show as plain text, and nothing runs
  - a website saved as `javascript:` is refused
  - the app makes no requests to the internet (fonts are bundled)
- `keyboard.spec.ts`: `/` focuses the search box, Enter opens a row, focus rings show, and dialogs keep focus inside.
- `layout.spec.ts`: every page works at 1024px wide with nothing overlapping. (G4)
- `performance.spec.ts`: with about 1,000 records of each kind, tables, search, the pipeline and the dashboard respond within set time limits. (G6)

### By hand (criteria 7 and 8)

- Walk through every section and action in Chrome as a salesperson would, with the console open.
- Compare the dashboard and pipeline with the option D screenshots, and every other screen with the spec and the brand.
- On Windows: install, `npm run dev`, `npm test` and `npm run seed`.
