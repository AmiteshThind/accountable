# Plan: the Accountable MVP

Build the sales CRM in `docs/intent.md` and `docs/spec.md`. Match mockup 2, the Rail (`docs/mockups/2-rail.png`), and the layout and tokens in spec sections 2.1 to 2.8. `README.md`, `docs/intent.md`, `docs/spec.md`, and `docs/mockups/` stay as they are.

No application code exists yet. Each phase is done when its tests pass and the screen for that phase holds up after a refresh.

## Files that change

`docs/STATUS.md` is the only existing file this build edits. It records setup, the commands, and how far the build has got. The database file `data/accountable.db` is created at runtime and is already ignored by git.

### Root

| File | Role |
|---|---|
| `package.json` | npm workspaces (`frontend`). Scripts `dev`, `dev:api`, `dev:web`, `seed`, `test`. `postinstall` runs `uv sync`. |
| `pyproject.toml`, `uv.lock` | Python 3.12, FastAPI, Uvicorn, SQLAlchemy Core, Pydantic, pytest, httpx. |
| `playwright.config.ts` | Playwright Test, `testDir` `e2e`, installed Google Chrome (`channel: "chrome"`), one worker. |

### Backend

Business rules live in one module per area. Route functions call those modules and do not change data themselves.

| File | Role |
|---|---|
| `backend/__init__.py` | Package marker. |
| `backend/main.py` | FastAPI app. On startup, create tables and seed an empty database. Mounts the routers under `/api`. |
| `backend/db.py` | Engine and connection. Reads `ACCOUNTABLE_DB` when the app starts, not at import. Turns SQLite foreign keys on for every connection. |
| `backend/schema.py` | SQLAlchemy Core tables and indexes. |
| `backend/clock.py` | `today()` from `ACCOUNTABLE_TODAY` (`YYYY-MM-DD`) or the computer's local date. Read on each call. |
| `backend/stages.py` | Stage list, usual probabilities, expected revenue, late days, and the one `change_stage` function. |
| `backend/seed.py` | Sample data. `python -m backend.seed` is what `npm run seed` runs. |
| `backend/organizations.py` | Organization rules, list counts, delete preview, delete. |
| `backend/contacts.py` | Contact rules, status filter, delete preview, delete. |
| `backend/deals.py` | Deal rules, list fields (expected revenue, late, set-by-hand), move, delete preview, delete. |
| `backend/activities.py` | Activities, timelines, follow-ups. |
| `backend/dashboard.py` | Dashboard figures, charts, funnel, follow-ups, recent activity. |
| `backend/routes/organizations.py` | Thin routes. |
| `backend/routes/contacts.py` | Thin routes. `GET` accepts `?status=`. |
| `backend/routes/deals.py` | Thin routes, including `POST /deals/{id}/move`. |
| `backend/routes/activities.py` | Thin routes. |
| `backend/routes/dashboard.py` | `GET /dashboard` and `GET /meta`. |
| `backend/tests/` | pytest, listed in Proof. |

### Frontend

`frontend/` is the Vite workspace. One CSS file holds the spec 2.1 tokens. Lists return every row from the API. Search, sort, and the contact status chips run in the browser. The dataset is the sample size, and status chips need the full list so their counts stay honest while a search is typed.

| File | Role |
|---|---|
| `frontend/package.json`, `frontend/index.html`, `frontend/vite.config.ts`, `frontend/tsconfig.json` | Vite, React, TypeScript strict. Dev server port `VITE_PORT` or 5173. Proxies `/api` to `VITE_API_ORIGIN` or `http://127.0.0.1:8000`. |
| `frontend/src/main.tsx`, `frontend/src/App.tsx` | Router, TanStack Query, fonts. |
| `frontend/src/styles/tokens.css` | The only place color, type, radius, and spacing tokens are defined. |
| `frontend/src/api/client.ts`, `frontend/src/api/types.ts` | Typed `fetch` of the JSON API. Field names stay snake_case. |
| `frontend/src/lib/money.ts` | `$12,500`, chart-axis `$150k`, and the expected-revenue formula. |
| `frontend/src/lib/dates.ts` | `2026-12-12`, `2026-12-12 16:40`, greeting, late days, follow-up groups. |
| `frontend/src/lib/stages.ts` | Stage probabilities and the optimistic column totals. |
| `frontend/src/lib/search.ts` | Case-insensitive match against the text of the cells on screen. |
| `frontend/src/components/Shell.tsx` | Left nav, page title row, offline banner, notices. |
| `frontend/src/components/DataTable.tsx` | Shared table: search, sortable headings, sticky header, count, row click, Edit and Delete. |
| `frontend/src/components/Dialog.tsx` | Add and edit dialog. Escape closes it. |
| `frontend/src/components/ConfirmDelete.tsx` | Delete confirmation with the server's counts. |
| `frontend/src/components/Notice.tsx` | Bottom-right notice, gone after 4 seconds. |
| `frontend/src/components/Timeline.tsx` | Timeline shared by the contact and deal pages. |
| `frontend/src/components/ActivityForm.tsx` | Log and edit an activity. |
| `frontend/src/pages/Dashboard.tsx` | Landing page. |
| `frontend/src/pages/Organizations.tsx`, `Organization.tsx` | Table and record. |
| `frontend/src/pages/Contacts.tsx`, `Contact.tsx` | Table, status filter, and record. |
| `frontend/src/pages/Deals.tsx`, `Deal.tsx` | Table and record, including the stage control. |
| `frontend/src/pages/Pipeline.tsx` | Board, summary, search, column add. |
| `frontend/src/lib/*.test.ts` | Vitest, listed in Proof. |

### End to end

| File | Role |
|---|---|
| `e2e/support.ts` | Console and page-error collector. Fails the test on any console error. |
| `e2e/*.spec.ts` | Playwright tests listed in Proof. |

### API shape the files share

JSON under `/api`. Unknown ids return 404. Invalid fields return 422 with a message per field. Dates are `YYYY-MM-DD`. Timestamps are UTC ISO strings. The client formats them in the computer's local zone.

`GET /meta` returns the six stages with their usual probabilities, and `today`.

A deal payload includes `expected_revenue`, `days_late` (null when the deal is not late), and `probability_set_by_hand`. The client displays those. It does not recompute them, except for the optimistic pipeline totals in phase 7.

`POST /deals/{id}/move` takes `{ "stage", "index" }` and returns the deal, the open-pipeline totals, each column's value and expected revenue, the late count, and notice fields: `marked` (`won`, `lost`, or null), `close_date`, `contact_became_customer`, `contact_name`.

Money in the API is whole dollars. Probability is a whole percent.

## Order of work

Work the phases in order. A later phase may use an earlier module. It should not invent a second way to change a stage, round money, or delete a record.

Shared rules for every phase that writes data:

- Expected revenue of one deal is `(value * probability + 50) // 100`, with value and probability non-negative integers. Totals add those already-rounded amounts. Python's `round` is not used. The same expression lives in `backend/stages.py` and `frontend/src/lib/money.ts`.
- `probability_set_by_hand` is true when the deal is in an open stage and its probability is not that stage's usual value. Won is always 100. Lost is always 0. There is no extra column.
- `change_stage(deal_id, new_stage, probability_override=None)` is the only writer of `stage_changes` and the only place that applies the win, loss, and reopen rules. The board, the deal page, and the edit form all call it. A move inside the same stage does not call it. Creating a deal does not write a stage change. For an open stage, `probability_override` is the value the edit form is saving. The board and the deal-page stage control pass no override, so the new stage's usual probability is stored.
- Moving to Won or Lost sets `close_date` to `today()`, forces the fixed probability, and ignores any override. Won promotes the main contact to Customer when there is one and they are not a customer yet. Lost leaves contact status alone. Reopening a won or lost deal sets the usual probability of the open stage, keeps the close date, and leaves contact status alone.
- Deletes run in one transaction with foreign keys on. The database does not cascade. The module nulls or removes the linked rows, then deletes the record, so the preview counts and the delete agree.
- After a mutation the client invalidates the lists, the open record, timelines, and the dashboard query. That is how a win or a new follow-up shows up with no full page reload.
- Icon buttons have accessible names: `Edit Northwind Logistics`, `Delete Northwind Logistics`. Tests look up roles and those names.

### Phase 1 — Commands and shell

Create the root scripts, the FastAPI app, and the Vite app, wired together.

- `npm install` installs the workspace and runs `uv sync`.
- `npm run dev` starts Uvicorn on port 8000 and Vite on port 5173, and opens the dashboard. `dev:api` and `dev:web` are the two halves, so Playwright can start them without opening a window.
- The proxy forwards `/api` to the API. The offline banner reads `Can't reach Accountable. Check that npm run dev is still running, then refresh.` when a request cannot connect.
- The shell is a 220px white left column, no top bar. Wordmark "Accountable". Nav order: Dashboard, Pipeline, Deals, Contacts, Organizations. Routes: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`. The app opens on `/`. The current item is a Sea Green pill with Midnight text. Icons are lucide, 18px.
- Fonts come from Fontsource (Instrument Sans, Instrument Serif, JetBrains Mono), imported in `main.tsx`, so the app needs no network.
- `tokens.css` defines the spec 2.1 colors, type sizes, radii, and the 4/8/12/16/24/32 spacing scale. Later phases use those variables and add no new palette.
- Pages in this phase are titles only, plus the dashboard date and greeting: "Good morning" before 12:00, "Good afternoon" before 18:00, "Good evening" from 18:00, from the computer's local time. The greeting is the only Instrument Serif on this screen besides empty states later.
- `docs/STATUS.md` documents the one-time setup: install Node and uv, then `npm install`, then `npm run dev`.

Done when the browser lands on the dashboard shell, both servers are up, and the phase 1 tests pass.

### Phase 2 — Database, clock, and sample data

Add the tables, startup seed, and `GET /meta`.

Tables, as in spec 3.3: `organizations`, `contacts`, `deals`, `activities`, `stage_changes`. Integer primary keys. `activities` has a check that exactly one of `contact_id` and `deal_id` is set. `follow_up_done` is stored only as done when `follow_up_date` is set. Indexes on the foreign keys and on `follow_up_date`.

`ACCOUNTABLE_DB` defaults to `data/accountable.db`. Tests pass a different path. `ACCOUNTABLE_SEED=0` creates tables and skips the sample data, for rule tests that insert their own rows.

Seed, called on startup when `organizations` is empty, and by `npm run seed`:

- Wipe the five tables, then insert. If the file is locked because `npm run dev` is running, exit and tell the user to stop it.
- Counts are exact: 12 organizations, 28 contacts, 32 deals, 80 activities.
- Contacts include every status, and at least 3 have no organization.
- Deals cover every stage: New 5, Qualified 4, Proposal 4, Negotiation 3, Won 12, Lost 4. At least 10 of the last 12 months, including the current month, have a won deal. At least 3 open deals are late, at least 2 open deals have no close date, at least 2 open deals have a hand-set probability, and at least 2 deals have no main contact. Every won deal has a main contact whose status is Customer.
- A deal still at New has no stage-change rows. Every other deal has a chain from New to its current stage.
- Activities include notes, calls, and emails. Follow-ups include at least 2 overdue, exactly 1 due today, at least 2 due within the next 14 days and not today, and at least 2 already done.
- Names and companies are fictional, drawn from fixed lists. The random seed is the creation date as `YYYYMMDD`, and every date is an offset from `today()`. The same day produces the same database.
- Tests assert these invariants. They do not assert the example dollars printed on the mockup. Those numbers illustrate the layout.

`GET /meta` returns the stages New 10, Qualified 30, Proposal 50, Negotiation 70, Won 100, Lost 0, and `today`.

Done when a new database is alive on first start, `npm run seed` replaces it, and the seed tests pass against a private database file.

### Phase 3 — Organizations

Module, routes, table, dialog, record page.

- Fields: name required, website optional, industry optional, notes optional. On save, a website with no scheme is stored with `https://` in front. The table and the record show it as a link.
- `GET /organizations` adds contact count, open-deal count, and open value (deals in the four open stages).
- `GET /organizations/{id}` includes that organization's contacts and deals.
- The table columns and default sort are spec 1.4. Search matches the text of the cells, ignoring case. Click a heading to sort, click again to reverse, with an arrow. The count reads `12 organizations`, or `3 of 12 organizations` while a search is on. All rows are on one page. The header stays visible. Edit and Delete sit at the end of the row. The rest of the row opens the record.
- The record page shows industry, website, notes, open pipeline value, value won to date, then the contacts and the deals. Each linked row opens that record.
- Delete preview and delete: contacts and deals are kept, their organization is cleared, activities stay. Confirmation: `Delete Northwind Logistics? Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone.` Use the real name and counts, with a singular noun when the count is 1. Buttons are Cancel and Delete. Escape cancels.

Done when an organization can be added, found, sorted, edited, opened, and deleted, and a refresh shows the change.

### Phase 4 — Contacts

- Fields: name required, email optional and must look like an email when present, phone optional, job title optional, organization optional, status required. A new contact starts as Lead.
- `GET /contacts?status=` filters to Lead, Qualified, or Customer. The page loads the full list and filters in the browser so the chips can show counts. Chips: All, Lead, Qualified, Customer, each with its count of the full list. The chip and the search both apply. A missing organization renders as `None` in the table and `No organization` on the record.
- The record shows the status pill, job title, organization link, mailto email, phone, the deals where this person is the main contact, and the timeline column. The timeline is filled in phase 6. Log activity is hidden until then.
- Delete keeps their deals, clears `main_contact_id`, and deletes activities logged on that contact. Confirmation: `Delete Jane Park? Their 2 deals will be kept, with no main contact. Their 5 activities will be deleted. This can't be undone.`

Done when a contact can be saved with no organization, filtered by status, and deleted with the confirmation above, and the deals remain with no main contact.

### Phase 5 — Deals and stage changes

- Fields: name required, organization required, main contact optional, stage required, value required (whole dollars, zero or more), probability a whole percent from 0 to 100, close date optional, position stored and not shown.
- A deal left with no organization after phase 3 can be opened. Its next save requires an organization. New deals require one. The main-contact picker lists that organization's contacts first, then everyone else. Any contact may be chosen.
- A new deal starts at New, or at the stage passed in by the form. Probability starts at that stage's usual value. A probability sent on create for an open stage is kept, and shows `Set by hand` when it differs. Position is 0 in that stage's column, and the other cards in the column shift down.
- The edit form fills the usual probability when the stage field changes. The user can type another probability before saving an open deal. Won and Lost show 100 and 0 and do not accept another value. Saving a stage change goes through `change_stage`.
- Late: an open deal whose close date is before today. No close date is never late. Won and Lost are never late. The table shows `Late` and the number of days.
- The deals table starts sorted by close date, soonest first, undated deals last. Reversing the column keeps undated deals last.
- The deal page shows the stage pill, `Late` when it applies, Edit and Delete, a row of the six stages with the current one filled, and `Mark won` and `Mark lost`. Choosing a stage or either mark button calls move's stage path through `change_stage` and leaves position at the top of the destination column. Then the facts: value, probability, expected revenue, close date, organization, main contact. `Set by hand` uses marigold text.
- A move to Won or Lost shows a notice: `Kiln monitoring marked won. Close date set to 2026-12-12.` Add ` Priya Shah is now a customer.` only when `contact_became_customer` is true. Lost uses the same pattern without the customer sentence.
- Delete removes the deal's activities and stage changes. The organization and the contact stay. Confirmation: `Delete Kiln monitoring? Its 4 activities and 3 stage changes will be deleted. This can't be undone.`
- A missing organization or main contact reads `None` in the table. The deal page says `No organization` when the link is empty.

Done when the win, loss, reopen, hand-set probability, late, and expected-revenue tests pass, and the deals table shows the same stage and probability the deal page saved.

### Phase 6 — Activities and timelines

- An activity belongs to the contact or the deal it was logged from, never both, and a later edit cannot move it to the other kind.
- Fields: type Note, Call, or Email, starting as Note. Description required. When is a required date and time, starting as now, stored in UTC. Follow-up date optional. Done starts false, and only exists with a follow-up date. Clearing the follow-up date clears done.
- Log and edit use the dialog in spec 2.6. Save puts the entry at the top of the timeline. Edit and Delete appear on activities. Stage changes have neither.
- Delete confirmation: `Delete this activity? This can't be undone.`
- Deal timeline: that deal's activities and stage changes, newest first. A stage change reads `Moved from Proposal to Negotiation`.
- Contact timeline: activities logged on that contact, plus activities and stage changes of deals where they are the main contact. Deal entries name the deal.
- An organization has no timeline.
- The follow-up checkbox on a timeline marks it done through `PATCH`. Phase 8 puts the same control on the dashboard.

Done when logging, editing, and deleting an activity on a contact and on a deal survives a refresh, and both timelines match the tests.

### Phase 7 — Pipeline

The daily board, spec 2.4, using dnd-kit with a pointer sensor and a keyboard sensor. A small movement threshold lets a click open the deal.

- Six columns, Won and Lost included. Widths about 1.2 : 1.2 : 1.2 : 1.2 : 0.82 : 0.7. Below 1280px the board scrolls sideways. Dragging near the left or right edge scrolls the board.
- Each column is a grey well, scrolls on its own, and the page does not grow with the longest column.
- Cards: open deals show name, organization, value, probability, and close date. `Set by hand` and `Late, 4 days` use the spec colors. Won and lost cards show name, value, and close date. A long name ends in an ellipsis. No colored edge and no shadow until the card is dragged. A gap shows where it will land.
- Dropping on another column calls `POST /deals/{id}/move` with that stage and the index. Dropping in the same column sends the same stage and the new index, and `change_stage` is not called. Index 0 is the top. Positions in the affected columns are rewritten as 0..n-1. The order is still there after a refresh.
- On drop, the client recomputes open value, expected revenue, and each column's figures from the deals it already has, using `money.ts` and the stage's usual probability when the stage changed. When the response arrives, those figures are replaced with the server's. If the save fails, the card returns to where it was and a notice says why.
- The summary counts open deals only: open value, expected revenue, and the late count. Under that, a flat bar shows each open stage's share of open value, in stage order, with the four percentages. Column headers show that column's own value and expected revenue, including Won and Lost.
- The header search filters cards by deal name, organization, or main contact. Totals stay on the full set. A line reads `Showing 3 of 32 deals. Totals include every deal.` Dragging is off while that search has text, so a hidden card cannot be reordered by accident.
- `+` on a column opens the new-deal form at that stage. The saved deal appears at the top of the column. The page's New deal button opens the same form at New.
- Escape cancels a drag that has not been dropped.

Done when a drag across columns and a drag within a column both survive a refresh, the deals table shows the new stage and probability, and the totals change on drop.

### Phase 8 — Dashboard and the finished pass

Build the Rail dashboard from spec 2.3 and `docs/mockups/2-rail.png`.

- Four figures in one row. Revenue won and deals won cover the last 12 calendar months, including this month, from won deals' close dates. Months with no wins are present at zero. Open pipeline value, open count, and expected revenue are as of today and include only the four open stages.
- Wide column and rail, about 2:1. Line chart and bar chart side by side, funnel under them, follow-ups then recent activity in the rail. On a narrower window the rail stacks under the charts.
- Revenue won is a 2.5px line in Sea Green text on a flat Sea Green tint. Deals won are Midnight bars. The funnel is one bar per open stage, width as a share of the largest open stage, Negotiation in Cerulean `#118AB2`. The right side of each row shows value and expected revenue. Axis money may use `$30k`. Everywhere else, money is the full `$12,500`. Gridlines are pale and horizontal only.
- Follow-ups: every overdue one, then upcoming ones due within 14 days, overdue first. A follow-up due today is upcoming and shows `Today`. Each row has a checkbox, the description, and a link to the contact or deal. Checking it marks it done and the row leaves. Empty copy is `No follow-ups due.`
- Recent activity is the 10 newest activities and stage changes. A stage change uses the same `Moved from X to Y` line as the timeline, with its icon on a flat Sea Green tint.
- Empty states use Instrument Serif for the sentence: `No follow-ups due.`, `No deals won in the last 12 months.`, `No activity yet.`, `No contacts match that search.`
- Loading is pale blocks in the shape of the panels. A successful save closes the dialog and adds no success banner.
- `docs/STATUS.md` records the setup, `npm run dev`, `npm run seed`, and `npm test`.

Done when the dashboard figures match `GET /dashboard`, a deal marked won and a follow-up marked done change this page without a reload, and the Proof tests pass. Then use the app once in the browser, in the founder's order: dashboard, pipeline, deals, contacts, organizations, including search, sort, create, edit, delete, a drag, an activity, and a follow-up. Note that pass in `docs/STATUS.md`, including that the console was clean.

## Risks

**Drag and drop is the fragile part.** Position, a cross-column stage change, a click that must still open the deal, keyboard pickup, and edge scrolling all meet in one component. Build the move API and its tests in phase 5 before the board. Keep the board as a caller of `POST /deals/{id}/move`. If a drop feels right but the refresh does not, the bug is the index written to `position`, not the styling.

**Two copies of the money formula.** The optimistic totals and the API both round. They share the integer expression in this plan. A Python `round` or a `Math.round` of a float division will drift on halves, and the column figures will twitch when the response lands.

**Today is three clocks.** The browser greeting uses local time. Late, overdue, and won close dates use the server's `today()`. Tests set `ACCOUNTABLE_TODAY` and run the browser in UTC on that same date. If those diverge, a deal is late on the server and not in the browser.

**The engine must not be created at import.** pytest and Playwright set `ACCOUNTABLE_DB` before startup. An engine opened at import time writes the founder's `data/accountable.db` from a test. Create it when the app starts, and give every test its own file.

**Delete counts can lie if a second path deletes.** Preview and delete live in the same module and the same transaction. Routes must not delete rows themselves. Seed inserts stage history directly, which is fine, because seed is not a user delete.

**Hand-set probability is easy to wipe.** Any stage change, including an edit that "keeps" the stage, resets probability to the usual value unless the form sends an override. The override applies only to open stages. Won and Lost ignore it.

**Search must not change pipeline totals.** Card filtering is visual. The summary and the column figures always come from every deal. Dragging while cards are hidden is turned off so indexes are not saved against a list the user cannot see.

**Sample data shifts with the date.** Assert counts, stage coverage, and follow-up buckets. Look up a late deal through the API inside a test. Do not hard-code a company name or the mockup's `$154,600`.

**Chrome has to be the installed Google Chrome.** Playwright's downloaded Chromium is not the browser for this project. `channel: "chrome"` and one worker keep the end-to-end run on a single private database.

## Proof

`npm test` runs pytest, then Vitest, then Playwright, and exits non-zero if any of them fail. Playwright starts its own API and Vite on ports 8010 and 5174 with `ACCOUNTABLE_DB` pointed at a file that is not `data/accountable.db`, `ACCOUNTABLE_TODAY=2026-06-15`, and the browser timezone UTC. Rule tests use `ACCOUNTABLE_SEED=0` and insert the rows they need. Seed tests use the sample data.

### Unit tests, pytest

`backend/tests/test_clock.py`

- `test_today_reads_the_environment` — `ACCOUNTABLE_TODAY` wins over the machine clock, and `today()` reads it on each call.

`backend/tests/test_seed.py`

- `test_empty_database_seeds_itself` — a new file ends with 12, 28, 32, and 80 rows.
- `test_same_day_is_identical` — seeding twice on the same `ACCOUNTABLE_TODAY` produces the same names and dates.
- `test_seed_covers_every_status_and_stage` — every contact status, every stage, the stage counts in phase 2, contacts with no organization, deals with no main contact.
- `test_won_deals_span_the_year` — at least 10 of the 12 months have a win, including the current month, and each won deal's main contact is a customer.
- `test_late_hand_set_and_undated` — at least 3 late open deals, at least 2 undated open deals, at least 2 open deals with a hand-set probability.
- `test_stage_chains` — New deals have no stage changes. Every other deal has a chain from New to its current stage.
- `test_follow_up_buckets` — at least 2 overdue, exactly 1 due today, at least 2 in the next 14 days, at least 2 done.
- `test_seed_command_replaces_rows` — after a row is edited, seeding restores the sample set.

`backend/tests/test_organizations.py`

- `test_create_requires_name` — missing name is 422.
- `test_website_gains_a_scheme` — `acme.example` is stored as `https://acme.example`.
- `test_list_includes_open_value` — contact count, open-deal count, and open value match the rows.
- `test_get_includes_contacts_and_deals`.
- `test_delete_unlinks_and_keeps_records` — contacts, deals, and their activities remain, organization ids are cleared, and the preview counts match the delete.
- `test_unknown_organization_is_404`.

`backend/tests/test_contacts.py`

- `test_new_contact_starts_as_lead` — and may be saved with no organization.
- `test_email_must_look_like_an_email` — a bad email is 422, a blank email is allowed.
- `test_status_filter` — `?status=Lead` returns only leads.
- `test_delete_clears_main_contact_and_drops_contact_activities` — deals remain, `main_contact_id` is null, activities on the contact are gone, activities on those deals remain, preview counts match.

`backend/tests/test_deals.py`

- `test_create_requires_organization_name_and_value` — value rejects fractions and negatives. A missing main contact is allowed. The stage defaults to New and probability 10. No stage change is written.
- `test_expected_revenue_rounds_half_up` — 1 at 50% is 1, 3 at 50% is 2, and a total is the sum of the rounded deals.
- `test_hand_set_probability_is_kept_until_the_stage_changes` — a saved override is returned as `probability_set_by_hand`, and a later stage change replaces it with the new usual value.
- `test_won_and_lost_reject_an_override` — Won stays 100 and Lost stays 0.
- `test_late_deals` — an open deal before today is late with the right day count. No close date, Won, and Lost are not late.
- `test_mark_won_sets_close_date_and_promotes_the_contact` — close date is today, probability is 100, a Qualified main contact becomes Customer, and the notice flag is set. A contact who is already a customer is not flagged.
- `test_mark_lost_does_not_change_the_contact` — close date today, probability 0, status unchanged.
- `test_reopen_keeps_the_close_date_and_the_status` — probability becomes the open stage's usual value.
- `test_orphan_deal_requires_an_organization_on_the_next_save` — after the organization is deleted, a patch that still has no organization is 422, and a patch that sets one succeeds.
- `test_delete_removes_activities_and_stage_changes` — the organization and the contact remain, and the preview counts match.

`backend/tests/test_move.py`

- `test_move_to_another_stage_writes_one_stage_change` — probability, close date, and contact status follow `change_stage`. Position becomes the requested index.
- `test_reorder_inside_a_column_does_not_change_stage` — no stage-change row, same probability, and the new order is 0..n-1.
- `test_drop_at_the_top_and_the_bottom` — index 0 and the last index stick after a fresh read.
- `test_new_deal_is_inserted_at_the_top`.

`backend/tests/test_activities.py`

- `test_activity_needs_exactly_one_parent` — neither and both are 422.
- `test_patch_cannot_move_the_activity_to_the_other_kind`.
- `test_done_requires_a_follow_up_date` — clearing the date clears done.
- `test_deal_timeline_is_newest_first` — activities and `Moved from Proposal to Negotiation`, and not the contact's other activities.
- `test_contact_timeline_includes_their_deals` — own activities, plus activities and stage changes on deals where they are the main contact, each deal entry named.
- `test_delete_activity_leaves_the_parent`.

`backend/tests/test_dashboard.py`

- `test_twelve_months_include_zeros` — 12 buckets, current month included, a month with no win is 0.
- `test_open_pipeline_excludes_won_and_lost` — value, count, and expected revenue match the open deals, using the sum of rounded amounts.
- `test_funnel_matches_the_open_stages` — each stage's value, count, and expected revenue.
- `test_follow_ups_are_overdue_then_the_next_14_days` — done items are absent, today is not overdue, a date 15 days out is absent.
- `test_recent_activity_is_the_ten_newest` — activities and stage changes together.
- `test_marking_won_changes_the_figures` — open pipeline drops, the won month rises, on the next `GET`.
- `test_a_new_follow_up_appears`.

### Unit tests, Vitest

`frontend/src/lib/money.test.ts`

- `test_formats_whole_dollars` — `12500` becomes `$12,500`.
- `test_shortens_axis_money` — `150000` becomes `$150k`.
- `test_expected_revenue_matches_the_backend_halves` — 1 at 50% is 1, 3 at 50% is 2.
- `test_totals_add_rounded_deals` — 1 at 50% plus 1 at 50% is 2, not a second rounding of the sum.

`frontend/src/lib/dates.test.ts`

- `test_formats_dates_and_times` — `2026-12-12` and `2026-12-12 16:40`.
- `test_greeting_boundaries` — 11:59 morning, 12:00 afternoon, 17:59 afternoon, 18:00 evening.
- `test_follow_up_groups` — before today is overdue, today is upcoming and labeled Today, day 14 is included, day 15 is not.

`frontend/src/lib/stages.test.ts`

- `test_usual_probabilities` — the six spec values.
- `test_optimistic_totals_after_a_stage_change` — moving a deal to Negotiation replaces a hand-set probability with 70 and the column expected revenue uses the rounded figure.
- `test_reorder_does_not_change_totals`.

`frontend/src/lib/search.test.ts`

- `test_search_is_case_insensitive_and_uses_the_visible_cells` — `PARK` matches a name, and a query matches formatted money on screen.

### End-to-end tests, Playwright

Every spec uses `e2e/support.ts`, so a console error fails the test. The sample data is the seed for `2026-06-15`.

`e2e/startup.spec.ts`

- `test_opens_on_the_dashboard_with_sample_data` — the five nav items, the greeting, and figures that are not empty. Pipeline is second in the nav. The current item is Dashboard.

`e2e/organizations.spec.ts`

- `test_search_sort_create_edit_and_delete` — create a company, find it by search, reverse the name sort, edit the industry, reload, and see the edit. Delete asks with the real counts, then the contacts and deals still exist with no organization.

`e2e/contacts.spec.ts`

- `test_filter_and_save_without_an_organization` — the Lead chip, a new contact with no organization, and that contact's page shows `No organization`.

`e2e/deals.spec.ts`

- `test_create_edit_and_late_deal` — a deal requires an organization and saves with no main contact. A hand-set probability shows `Set by hand` after save. A late open deal shows `Late` and the day count. A reload keeps the edit.

`e2e/pipeline.spec.ts`

- `test_drag_across_columns_changes_stage_and_probability` — drop a New card on Qualified, the board totals change, and the deals table shows Qualified and 30%.
- `test_reorder_inside_a_column_survives_a_reload` — drop a card above another in its own column, reload, and it is still there.
- `test_keyboard_move` — pick up a card from the keyboard and drop it in another column.
- `test_add_from_a_column` — `+` on Proposal creates a deal at Proposal, at the top of that column.
- `test_search_does_not_change_totals` — the open-pipeline figure stays the same while a search narrows the cards, and the showing-of line is present.

`e2e/activities.spec.ts`

- `test_log_activity_on_a_contact_and_a_deal` — each timeline shows the new entry first. The deal entry on the contact names the deal when that contact is the main contact.
- `test_stage_change_appears_on_the_timeline_and_the_dashboard` — `Moved from Proposal to Negotiation` on the deal and in recent activity.
- `test_follow_up_can_be_marked_done` — an overdue or today follow-up is on the dashboard, the checkbox removes it, and a reload keeps it done.
- `test_edit_and_delete_an_activity` — the confirmation appears, and the entry is gone after delete.

`e2e/dashboard.spec.ts`

- `test_charts_and_figures_match_the_api` — a line chart, a bar chart, and the pipeline funnel are on the page. The four figures equal `GET /api/dashboard`.
- `test_marking_won_updates_the_dashboard_without_a_reload` — mark a deal won from its page, return to the dashboard, and the open pipeline and the won figures have moved.
